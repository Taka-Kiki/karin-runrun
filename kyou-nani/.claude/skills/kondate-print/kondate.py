"""kyou-nani「2週間シート」用の補助スクリプト（kondate-print スキルから使う）。

  python kondate.py context          配るための材料（手札カタログ・直近シート・設定・急ぎ候補）をJSONで出力
  python kondate.py save <file.json> シートを保存（sheets/current と sheets/history）。addToCatalog があればメニューにも登録
  python kondate.py print            ブラウザでアプリを開き、自動で印刷ダイアログを出す

標準ライブラリのみ。Firebase RTDB の REST API を使う（このDBは認証なしで読み書きできるルール）。
"""
import datetime
import json
import random
import sys
import time
import urllib.error
import urllib.request
import webbrowser

BASE = "https://kyou-nani-default-rtdb.asia-southeast1.firebasedatabase.app"
APP_URL = "https://taka-kiki.github.io/karin-runrun/kyou-nani/"
DECKS = ["meat", "fish", "quick", "rakuchin"]
SETTINGS_DEFAULT = {
    "counts": {"meat": 6, "fish": 4, "quick": 2, "rakuchin": 6},  # 手札（肉・魚）は選べるよう10枚以上
    "meatList": "豚こま 1kg・鶏もも 1kg・手羽元 0.8kg（安ければひき肉 300g）",
}
SHEET_DAYS = 14
AVOID_RECENT = 2
MEAT_DAY_INTERVAL_DAYS = 21
REDEAL_REPLACE_DAYS = 3      # 開始から3日以内の配り直しは置き換え扱い（前のシートの履歴を消す）
HISTORY_KEEP_DAYS = 120      # これより古い履歴は保存時に削除

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


def _request(path, method="GET", data=None):
    body = None if data is None else json.dumps(data, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        f"{BASE}/{path}.json",
        data=body,
        method=method,
        headers={"Content-Type": "application/json; charset=utf-8"},
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.loads(r.read().decode("utf-8") or "null")
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            raise SystemExit(
                f"Firebase が {path} への{'読み取り' if method == 'GET' else '書き込み'}を拒否しました。"
                "Firebase コンソールのルールに firebase-rules.json の内容（sheets を含む）を反映してください。"
            )
        raise


def get(path, default=None):
    try:
        v = _request(path)
    except SystemExit:
        if default is not None:
            return default
        raise
    return default if v is None else v


def as_list(v):
    if isinstance(v, list):
        return [x for x in v if x is not None]
    if isinstance(v, dict):
        return [v[k] for k in sorted(v, key=lambda k: (len(k), k))]
    return []


def sheet_start_for(day):
    """シートは日曜始まりの2週（カレンダーの行に合わせる）。日〜水ならその週の日曜、木〜土なら次の日曜（アプリと同じ）。"""
    wd = (day.weekday() + 1) % 7  # 日曜=0
    return day + datetime.timedelta(days=7 - wd if wd >= 4 else -wd)


def cmd_context():
    today = datetime.date.today()
    start_date = sheet_start_for(today)
    start = start_date.isoformat()
    end = (start_date + datetime.timedelta(days=SHEET_DAYS - 1)).isoformat()

    menu = as_list(get("menuList", []))
    catalog = {d: [] for d in DECKS}
    for m in menu:
        d = m.get("deck")
        if d in catalog:
            catalog[d].append(
                {
                    "name": m.get("name", "").strip(),
                    "main": m.get("main", ""),
                    "note": m.get("note", ""),
                    "twoDay": bool(m.get("twoDay")),
                    "favorite": "お気に入り" in (m.get("tags") or []),
                }
            )

    history = get("sheets/history", {})
    history = history if isinstance(history, dict) else {}
    past_keys = sorted(k for k in history if k < start)
    recent = []
    for k in past_keys[-AVOID_RECENT:]:
        h = history.get(k) or {}
        recent += as_list(h.get("cards")) + as_list(h.get("rakuchin"))
    last_meat = max((k for k in past_keys if (history.get(k) or {}).get("meatDay")), default=None)
    meat_day = last_meat is None or (start_date - datetime.date.fromisoformat(last_meat)).days >= MEAT_DAY_INTERVAL_DAYS

    raw_settings = get("sheets/settings", {})
    settings = {
        "counts": {**SETTINGS_DEFAULT["counts"], **((raw_settings or {}).get("counts") or {})},
        "meatList": (raw_settings or {}).get("meatList") or SETTINGS_DEFAULT["meatList"],
    }

    # 急ぎ候補：在庫タブで賞味期限が近いもの（期限切れ3日以内〜7日後）
    urgent = []
    for s in as_list(get("stock", [])):
        name = (s.get("name") or "").strip()
        if not name:
            continue
        reason = None
        exp = s.get("expiry")
        if exp:
            try:
                days = (datetime.date.fromisoformat(exp) - today).days
                # 在庫タブはふだん更新しないので、とうに期限が過ぎたもの（＝古いデータ）は候補にしない
                if -3 <= days <= 7:
                    reason = f"期限まで{days}日" if days >= 0 else "期限切れ"
                else:
                    continue
            except ValueError:
                pass
        # 📌（今ある食材）は外し忘れが多く古いままになりやすいので候補にしない
        if reason:
            urgent.append({"name": name, "reason": reason})

    out = {
        "today": start,
        "proposedStart": start,
        "proposedEnd": end,
        "settings": settings,
        "meatDaySuggested": meat_day,
        "lastMeatDay": last_meat,
        "recentNames": sorted(set(recent)),
        "currentSheet": get("sheets/current", {}) or None,
        "urgentCandidates": urgent[:10],
        "catalog": catalog,
    }
    print(json.dumps(out, ensure_ascii=False, indent=1))


def _card(c, default_deck=""):
    name = str(c.get("name", "")).strip()
    if not name:
        return None
    return {
        "name": name,
        "deck": c.get("deck") or default_deck,
        "main": c.get("main", ""),
        "note": c.get("note", ""),
        "twoDay": bool(c.get("twoDay")),
        "urgent": bool(c.get("urgent")),
        "week": c.get("week") if type(c.get("week")) is int and c.get("week") in (1, 2) else 0,
    }


def cmd_save(path):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    start = data.get("start") or sheet_start_for(datetime.date.today()).isoformat()
    datetime.date.fromisoformat(start)  # 形式チェック
    end = data.get("end") or (datetime.date.fromisoformat(start) + datetime.timedelta(days=SHEET_DAYS - 1)).isoformat()
    cards = [c for c in (_card(x) for x in data.get("cards", [])) if c]
    rakuchin = [c for c in (_card(x, "rakuchin") for x in data.get("rakuchin", [])) if c]
    if not cards:
        raise SystemExit("cards が空です")
    sheet = {
        "start": start,
        "end": end,
        "cards": cards,
        "rakuchin": rakuchin,
        "urgent": str(data.get("urgent", "")).strip(),
        "meatDay": bool(data.get("meatDay")),
        "meatList": str(data.get("meatList", "")).strip(),
        "createdAt": int(time.time() * 1000),
        "by": "claude",
    }
    start_date = datetime.date.fromisoformat(start)
    history = get("sheets/history", {})
    history = history if isinstance(history, dict) else {}
    current = get("sheets/current", {}) or {}
    updates = {
        start: {"cards": [c["name"] for c in cards], "rakuchin": [c["name"] for c in rakuchin], "meatDay": sheet["meatDay"]}
    }
    # 始めてすぐの配り直しは置き換え：前のシートは使わなかった扱いで履歴から消す
    cur_start = current.get("start")
    if cur_start and cur_start != start:
        try:
            if abs((start_date - datetime.date.fromisoformat(cur_start)).days) <= REDEAL_REPLACE_DAYS:
                updates[cur_start] = None
        except ValueError:
            pass
    for k in history:
        try:
            if (start_date - datetime.date.fromisoformat(k)).days > HISTORY_KEEP_DAYS:
                updates[k] = None
        except ValueError:
            pass
    _request("sheets/current", "PUT", sheet)
    _request("sheets/history", "PATCH", updates)
    # ぱぱっと・らくちんは献立メモ欄に文字で入れる（アプリで手直しできる）
    _request(
        "memo",
        "PATCH",
        {
            "quick": "、".join(c["name"] for c in cards if c["deck"] == "quick"),
            "rakuchin": "、".join(c["name"] for c in rakuchin),
        },
    )
    print(f"保存しました: {start}〜{end}（主菜 {len(cards)}枚 / らくちん {len(rakuchin)}種 / 肉の日 {'あり' if sheet['meatDay'] else 'なし'}）")

    # 新しい料理を手札カタログ（メニュー）に登録。既にある名前はスキップ
    add = [c for c in (_card(x) for x in data.get("addToCatalog", [])) if c and c["deck"] in DECKS]
    if add:
        menu = get("menuList", [])
        if not isinstance(menu, list):
            raise SystemExit("menuList が配列ではないため、カタログ登録をスキップしました")
        names = {(m or {}).get("name", "").strip() for m in menu}
        updates = {}
        idx = len(menu)
        tag_map = {"meat": ["メイン"], "fish": ["メイン", "魚"], "quick": ["メイン", "すぐできる"], "rakuchin": ["らくちん"]}
        for c in add:
            if c["name"] in names:
                continue
            updates[str(idx)] = {
                "id": f"m_{int(time.time() * 1000)}_{random.randrange(36**4):04x}",
                "name": c["name"],
                "tags": tag_map[c["deck"]],
                "usageCount": 0,
                "deck": c["deck"],
                "main": c["main"],
                "note": c["note"],
                "twoDay": c["twoDay"],
            }
            names.add(c["name"])
            idx += 1
        if updates:
            _request("menuList", "PATCH", updates)
            print("メニューに登録:", "、".join(u["name"] for u in updates.values()))


def cmd_print():
    url = APP_URL + "?print=sheet"
    webbrowser.open(url)
    print("ブラウザで開きました:", url)


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    cmd = sys.argv[1]
    if cmd == "context":
        cmd_context()
    elif cmd == "save" and len(sys.argv) >= 3:
        cmd_save(sys.argv[2])
    elif cmd == "print":
        cmd_print()
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
