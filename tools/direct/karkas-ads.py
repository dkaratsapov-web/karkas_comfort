#!/usr/bin/env python3
"""
karkas-ads — единый CLI для контекстной рекламы «Каркас Комфорт» (каркаскомфорт.рф):
  - Яндекс Вордстат API (парсинг одиночный и пакетный с авточисткой стоп-слов ИЖС -> CSV UTF-8 BOM + MD)
  - Яндекс Метрика API (счётчик 113852042: инфо, цели, отчёты)
  - Яндекс Директ API v5 / v501 (аудит РК/групп/ключей/объявлений/отчётов, минусация,
    сборка РК строго в ЧЕРНОВИК с валидацией лимитов + экспорт TSV для Директ Коммандера)

Режимы подключения (конфиг: ~/.config/karkas-yandex/env, вне git):
  1) Через защищённый мост админки: KARKAS_BRIDGE_URL + KARKAS_BRIDGE_TOKEN
  2) Напрямую: YANDEX_DIRECT_TOKEN (+ YANDEX_DIRECT_LOGIN, YANDEX_WORDSTAT_TOKEN, YANDEX_METRIKA_TOKEN)

Аппаратный предохранитель:
  - Все write-команды без --confirm работают в режиме --dry-run.
  - Методы запуска/модерации/удаления кампаний (resume, moderate, delete) в утилите отсутствуют.
"""

import argparse
import csv
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ENV_PATH = Path.home() / ".config" / "karkas-yandex" / "env"
REPO_ROOT = Path(__file__).resolve().parents[2]
STOP_WORDS_DEFAULT = REPO_ROOT / "docs" / "direct" / "semantics" / "stop-words-izhs.txt"


def load_env():
    env = dict(os.environ)
    if ENV_PATH.is_file():
        for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            env.setdefault(k, v)
    return env


def http_req(method, url, headers=None, body=None, timeout=45):
    data = body.encode("utf-8") if isinstance(body, str) else body
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", "replace")
            return resp.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "replace")
        return e.code, raw


class YandexClient:
    def __init__(self, env):
        self.env = env
        self.bridge_url = env.get("KARKAS_BRIDGE_URL", "").strip()
        self.bridge_token = env.get("KARKAS_BRIDGE_TOKEN", "").strip()
        self.direct_token = env.get("YANDEX_DIRECT_TOKEN", "").strip()
        self.direct_login = env.get("YANDEX_DIRECT_LOGIN", "").strip()
        self.direct_sandbox = env.get("YANDEX_DIRECT_SANDBOX", "").lower() in ("1", "true", "yes")
        self.wordstat_provider = env.get("YANDEX_WORDSTAT_PROVIDER", "direct").strip() or "direct"
        self.wordstat_token = env.get("YANDEX_WORDSTAT_TOKEN", "").strip() or self.direct_token
        self.wordstat_cloud_key = env.get("YANDEX_WORDSTAT_CLOUD_KEY", "").strip()
        self.wordstat_folder_id = env.get("YANDEX_WORDSTAT_FOLDER_ID", "").strip()
        self.metrika_token = env.get("YANDEX_METRIKA_TOKEN", "").strip() or self.direct_token
        self.metrika_counter = env.get("YANDEX_METRIKA_COUNTER", "113852042").strip() or "113852042"

    @property
    def via_bridge(self):
        return bool(self.bridge_url and self.bridge_token)

    def bridge_call(self, payload, timeout=55):
        st, raw = http_req(
            "POST",
            self.bridge_url,
            headers={
                "Authorization": f"Bearer {self.bridge_token}",
                "Content-Type": "application/json; charset=utf-8",
            },
            body=json.dumps(payload, ensure_ascii=False),
            timeout=timeout,
        )
        try:
            data = json.loads(raw)
        except Exception:
            raise RuntimeError(f"Bridge HTTP {st}: {raw[:300]}")
        if not data.get("ok"):
            raise RuntimeError(f"Bridge error ({st}): {data.get('error')} | {data.get('upstream', '')}")
        return data

    def direct_call(self, service, method, params, version="v5"):
        if method.lower() in ("resume", "moderate", "delete", "unarchive"):
            raise RuntimeError(f"Метод '{method}' запрещён предохранителем безопасности")
        if self.via_bridge:
            res = self.bridge_call({
                "action": "direct",
                "service": service,
                "version": version,
                "method": method,
                "params": params,
            })
            return res["data"]
        if not self.direct_token:
            raise RuntimeError("Не задан KARKAS_BRIDGE_TOKEN или YANDEX_DIRECT_TOKEN в ~/.config/karkas-yandex/env")
        host = "https://api-sandbox.direct.yandex.com" if self.direct_sandbox else "https://api.direct.yandex.com"
        headers = {
            "Authorization": f"Bearer {self.direct_token}",
            "Accept-Language": "ru",
            "Content-Type": "application/json; charset=utf-8",
        }
        if self.direct_login:
            headers["Client-Login"] = self.direct_login
        st, raw = http_req(
            "POST",
            f"{host}/json/{version}/{service}",
            headers=headers,
            body=json.dumps({"method": method, "params": params}, ensure_ascii=False),
        )
        data = json.loads(raw)
        if st >= 400 or "error" in data:
            raise RuntimeError(f"Direct API HTTP {st}: {data}")
        return data

    def direct_report(self, body):
        if self.via_bridge:
            for attempt in range(6):
                res = self.bridge_call({"action": "direct", "service": "reports", "body": body}, timeout=60)
                if res.get("http_code") == 200:
                    return res.get("tsv", "")
                time.sleep(3)
            raise RuntimeError("Отчёт Директа не успел сформироваться в отведённое время")
        if not self.direct_token:
            raise RuntimeError("Не задан токен Директа")
        host = "https://api-sandbox.direct.yandex.com" if self.direct_sandbox else "https://api.direct.yandex.com"
        headers = {
            "Authorization": f"Bearer {self.direct_token}",
            "Accept-Language": "ru",
            "Content-Type": "application/json; charset=utf-8",
            "returnMoneyInMicros": "false",
            "skipReportHeader": "true",
            "skipReportSummary": "true",
        }
        if self.direct_login:
            headers["Client-Login"] = self.direct_login
        for _ in range(6):
            st, raw = http_req("POST", f"{host}/json/v5/reports", headers=headers, body=json.dumps(body, ensure_ascii=False), timeout=60)
            if st == 200:
                return raw
            if st in (201, 202):
                time.sleep(3)
                continue
            raise RuntimeError(f"Reports API HTTP {st}: {raw[:400]}")
        raise RuntimeError("Отчёт Директа не сформировался")

    def wordstat_top(self, phrase, regions, limit=200):
        params = {"phrase": phrase, "numPhrases": limit, "regions": regions}
        if self.via_bridge:
            return self.bridge_call({"action": "wordstat", "endpoint": "topRequests", "params": params})["data"]
        if self.wordstat_provider == "cloud":
            if not self.wordstat_cloud_key or not self.wordstat_folder_id:
                raise RuntimeError("Не заданы YANDEX_WORDSTAT_CLOUD_KEY и YANDEX_WORDSTAT_FOLDER_ID")
            body = {
                "folderId": self.wordstat_folder_id,
                "phrase": phrase,
                "numPhrases": limit,
                "regions": [str(r) for r in regions],
            }
            st, raw = http_req(
                "POST",
                "https://searchapi.api.cloud.yandex.net/v2/wordstat/topRequests",
                headers={"Authorization": f"Api-Key {self.wordstat_cloud_key}", "Content-Type": "application/json"},
                body=json.dumps(body, ensure_ascii=False),
            )
        else:
            if not self.wordstat_token:
                raise RuntimeError("Не задан YANDEX_WORDSTAT_TOKEN / YANDEX_DIRECT_TOKEN")
            st, raw = http_req(
                "POST",
                "https://api.wordstat.yandex.net/v1/topRequests",
                headers={"Authorization": f"Bearer {self.wordstat_token}", "Content-Type": "application/json; charset=utf-8"},
                body=json.dumps(params, ensure_ascii=False),
            )
        if st >= 400:
            raise RuntimeError(f"Wordstat HTTP {st}: {raw[:400]}")
        return json.loads(raw)

    def metrika_get(self, path):
        if self.via_bridge:
            return self.bridge_call({"action": "metrika", "method": "GET", "path": path})["data"]
        if not self.metrika_token:
            raise RuntimeError("Не задан YANDEX_METRIKA_TOKEN / YANDEX_DIRECT_TOKEN")
        st, raw = http_req(
            "GET",
            f"https://api-metrika.yandex.net{path}",
            headers={"Authorization": f"OAuth {self.metrika_token}"},
        )
        if st >= 400:
            raise RuntimeError(f"Metrika HTTP {st}: {raw[:400]}")
        return json.loads(raw)


def parse_regions(raw):
    return [int(x) for x in re.split(r"[\s,;]+", str(raw).strip()) if x.isdigit()]


def load_stop_words(path_str=None):
    p = Path(path_str) if path_str else STOP_WORDS_DEFAULT
    if not p.is_file():
        return []
    out = []
    for line in p.read_text(encoding="utf-8").splitlines():
        line = line.strip().lower()
        if line and not line.startswith("#"):
            out.append(line)
    return out


def match_stop(phrase, stop_words):
    low = phrase.lower()
    tokens = set(re.findall(r"[a-zа-яё0-9]+", low))
    for sw in stop_words:
        if " " in sw:
            if sw in low:
                return sw
        else:
            if sw in tokens:
                return sw
    return None


def validate_spec(spec):
    errors = []
    if not spec.get("name"):
        errors.append("Отсутствует name кампании")
    sitelinks = spec.get("sitelinks", [])
    if spec.get("network", "SEARCH") == "SEARCH" and len(sitelinks) != 8:
        errors.append(f"Для поисковой РК требуется ровно 8 быстрых ссылок, сейчас: {len(sitelinks)}")
    if len(sitelinks) >= 4:
        s1 = sum(len(x.get("title", "")) for x in sitelinks[:4])
        if s1 > 66:
            errors.append(f"Сумма заголовков быстрых ссылок 1..4 = {s1} (> 66)")
    if len(sitelinks) >= 8:
        s2 = sum(len(x.get("title", "")) for x in sitelinks[4:8])
        if s2 > 66:
            errors.append(f"Сумма заголовков быстрых ссылок 5..8 = {s2} (> 66)")
    for i, sl in enumerate(sitelinks, 1):
        if len(sl.get("title", "")) > 30:
            errors.append(f"Быстрая ссылка #{i} title > 30 зн.")
        if len(sl.get("description", "")) > 60:
            errors.append(f"Быстрая ссылка #{i} description > 60 зн.")
    for gi, grp in enumerate(spec.get("groups", []), 1):
        if not grp.get("keywords"):
            errors.append(f"Группа #{gi} '{grp.get('name')}': пустой список keywords")
        for ai, ad in enumerate(grp.get("ads", []), 1):
            t1 = ad.get("title", "")
            t2 = ad.get("title2", "")
            tx = ad.get("text", "")
            du = ad.get("display_url_path", "")
            if len(t1) > 56:
                errors.append(f"Группа #{gi} объявление #{ai}: title ({len(t1)}) > 56")
            if len(t2) > 30:
                errors.append(f"Группа #{gi} объявление #{ai}: title2 ({len(t2)}) > 30")
            if len(tx) > 81:
                errors.append(f"Группа #{gi} объявление #{ai}: text ({len(tx)}) > 81")
            if len(du) > 20:
                errors.append(f"Группа #{gi} объявление #{ai}: display_url_path ({len(du)}) > 20")
            if any(len(w) > 22 for w in re.findall(r"[A-Za-zА-Яа-яЁё0-9-]+", t1)):
                errors.append(f"Группа #{gi} объявление #{ai}: в title есть слово длиннее 22 зн.")
            if any(len(w) > 23 for w in re.findall(r"[A-Za-zА-Яа-яЁё0-9-]+", tx)):
                errors.append(f"Группа #{gi} объявление #{ai}: в text есть слово длиннее 23 зн.")
    return errors


def cmd_check(cli, _args):
    print(f"Режим: {'мост админки (' + cli.bridge_url + ')' if cli.via_bridge else 'прямой API'}")
    if cli.via_bridge:
        try:
            st = cli.bridge_call({"action": "ping"})
            print("Мост ping:", json.dumps(st, ensure_ascii=False))
        except Exception as e:
            print("✗ Мост:", e)
            return 1

    ok_all = True
    try:
        res = cli.direct_call("campaigns", "get", {"SelectionCriteria": {}, "FieldNames": ["Id", "Name", "Status", "State"], "Page": {"Limit": 10}})
        camps = res.get("result", {}).get("Campaigns", [])
        print(f"✓ Яндекс Директ API v5: OK (кампаний в выборке: {len(camps)})")
    except Exception as e:
        print(f"✗ Яндекс Директ API v5: {e}")
        ok_all = False

    try:
        ws = cli.wordstat_top("каркасный дом", [14, 10819], limit=5)
        total = ws.get("totalCount", len(ws.get("topRequests", [])))
        print(f"✓ Яндекс Вордстат API: OK (тест «каркасный дом» в Твери/ТО: {total} показов/мес)")
    except Exception as e:
        print(f"✗ Яндекс Вордстат API: {e}")
        ok_all = False

    try:
        info = cli.metrika_get(f"/management/v1/counter/{cli.metrika_counter}")
        goals = cli.metrika_get(f"/management/v1/counter/{cli.metrika_counter}/goals")
        cname = info.get("counter", {}).get("name", cli.metrika_counter)
        gcnt = len(goals.get("goals", []))
        print(f"✓ Яндекс Метрика API: OK (счётчик #{cli.metrika_counter} «{cname}», целей: {gcnt})")
    except Exception as e:
        print(f"✗ Яндекс Метрика API: {e}")
        ok_all = False

    return 0 if ok_all else 1


def cmd_wordstat_top(cli, args):
    regs = parse_regions(args.regions)
    res = cli.wordstat_top(args.phrase, regs, limit=args.limit)
    items = res.get("topRequests", [])
    print(f"Фраза: «{args.phrase}» | Регионы: {regs} | TotalCount: {res.get('totalCount', '?')} | Строк: {len(items)}")
    for row in items[: args.limit]:
        p = row.get("phrase", "")
        c = int(row.get("count", 0))
        if c >= args.min_freq:
            print(f"{c:>7}  {p}")


def cmd_wordstat_batch(cli, args):
    regs = parse_regions(args.regions)
    masks = [
        line.strip()
        for line in Path(args.file).read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    stop_words = load_stop_words(args.stop_words)
    clean = {}
    trash = {}

    for idx, mask in enumerate(masks, 1):
        print(f"[{idx}/{len(masks)}] Парсинг «{mask}»...", file=sys.stderr)
        res = cli.wordstat_top(mask, regs, limit=args.limit)
        for row in res.get("topRequests", []):
            phrase = str(row.get("phrase", "")).strip()
            cnt = int(row.get("count", 0))
            if cnt < args.min_freq or not phrase:
                continue
            hit = match_stop(phrase, stop_words)
            if hit:
                if phrase not in trash or cnt > trash[phrase][0]:
                    trash[phrase] = (cnt, mask, hit)
            else:
                if phrase not in clean or cnt > clean[phrase][0]:
                    clean[phrase] = (cnt, mask)
        if idx < len(masks):
            time.sleep(args.delay)

    out_base = Path(args.out)
    out_base.parent.mkdir(parents=True, exist_ok=True)
    csv_path = out_base.with_suffix(".csv")
    md_path = out_base.with_suffix(".md")
    trash_path = out_base.parent / f"{out_base.name}-filtered.csv"

    sorted_clean = sorted(clean.items(), key=lambda x: (-x[1][0], x[0]))
    sorted_trash = sorted(trash.items(), key=lambda x: (-x[1][0], x[0]))

    with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Фраза", "Частотность", "Маска", "Регионы"])
        reg_str = ",".join(map(str, regs))
        for ph, (cnt, msk) in sorted_clean:
            w.writerow([ph, cnt, msk, reg_str])

    with trash_path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Отсеянная фраза", "Частотность", "Маска", "Стоп-слово"])
        for ph, (cnt, msk, sw) in sorted_trash:
            w.writerow([ph, cnt, msk, sw])

    lines = [
        f"# Семантическое ядро — {out_base.name}",
        "",
        f"- **Регионы (GeoID):** `{', '.join(map(str, regs))}`",
        f"- **Масок опрошено:** {len(masks)} | **Порог частотности:** ≥ {args.min_freq}",
        f"- **Чистых фраз:** **{len(sorted_clean)}** | **Отсеяно стоп-листом:** {len(sorted_trash)}",
        "",
        "## Топ-60 чистых фраз",
        "",
        "| Частотность | Фраза | Маска |",
        "| ---: | :--- | :--- |",
    ]
    for ph, (cnt, msk) in sorted_clean[:60]:
        lines.append(f"| {cnt} | {ph} | {msk} |")
    md_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(f"Готово: {csv_path} ({len(sorted_clean)} фраз), {md_path}, отсев: {trash_path} ({len(sorted_trash)} фраз)")


def cmd_metrika_info(cli, _args):
    data = cli.metrika_get(f"/management/v1/counter/{cli.metrika_counter}")
    print(json.dumps(data.get("counter", data), ensure_ascii=False, indent=2))


def cmd_metrika_goals(cli, _args):
    data = cli.metrika_get(f"/management/v1/counter/{cli.metrika_counter}/goals")
    for g in data.get("goals", []):
        print(f"{g.get('id')} | {g.get('type')} | {g.get('name')} | cond={g.get('conditions')}")


def cmd_metrika_report(cli, args):
    q = urllib.parse.urlencode({
        "ids": cli.metrika_counter,
        "date1": args.date_from,
        "date2": args.date_to,
        "metrics": args.metrics,
        "dimensions": args.dimensions,
        "limit": args.limit,
    })
    data = cli.metrika_get(f"/stat/v1/data?{q}")
    print(json.dumps(data, ensure_ascii=False, indent=2)[:12000])


def cmd_direct_campaigns(cli, _args):
    res = cli.direct_call("campaigns", "get", {
        "SelectionCriteria": {},
        "FieldNames": ["Id", "Name", "Type", "Status", "State", "DailyBudget"],
    })
    for c in res.get("result", {}).get("Campaigns", []):
        b = (c.get("DailyBudget") or {}).get("Amount", 0)
        b_rub = round(b / 1_000_000, 2) if b else 0
        print(f"{c['Id']} | {c['State']} / {c['Status']} | {c['Type']} | budget={b_rub} ₽ | {c['Name']}")


def cmd_direct_groups(cli, args):
    res = cli.direct_call("adgroups", "get", {
        "SelectionCriteria": {"CampaignIds": [args.campaign]},
        "FieldNames": ["Id", "Name", "Status", "RegionIds", "NegativeKeywords"],
    })
    print(json.dumps(res.get("result", {}).get("AdGroups", []), ensure_ascii=False, indent=2))


def cmd_direct_keywords(cli, args):
    res = cli.direct_call("keywords", "get", {
        "SelectionCriteria": {"CampaignIds": [args.campaign]},
        "FieldNames": ["Id", "AdGroupId", "Keyword", "Status", "State", "Bid"],
    })
    print(json.dumps(res.get("result", {}).get("Keywords", []), ensure_ascii=False, indent=2)[:12000])


def cmd_direct_ads(cli, args):
    res = cli.direct_call("ads", "get", {
        "SelectionCriteria": {"CampaignIds": [args.campaign]},
        "FieldNames": ["Id", "AdGroupId", "Status", "State", "Type"],
        "TextAdFieldNames": ["Title", "Title2", "Text", "Href", "DisplayUrlPath", "SitelinkSetId"],
    })
    print(json.dumps(res.get("result", {}).get("Ads", []), ensure_ascii=False, indent=2)[:12000])


def cmd_direct_report(cli, args):
    presets = {
        "CAMPAIGN": ("CAMPAIGN_PERFORMANCE_REPORT", ["CampaignId", "CampaignName", "Impressions", "Clicks", "Ctr", "AvgCpc", "Cost", "Conversions"]),
        "SEARCH_QUERY": ("SEARCH_QUERY_PERFORMANCE_REPORT", ["CampaignId", "AdGroupName", "Query", "Criterion", "Impressions", "Clicks", "Cost", "Conversions"]),
        "PLACEMENTS": ("CUSTOM_REPORT", ["CampaignId", "Placement", "Impressions", "Clicks", "Ctr", "Cost", "Conversions"]),
    }
    rtype, fields = presets[args.type]
    body = {
        "params": {
            "SelectionCriteria": {"DateFrom": args.date_from, "DateTo": args.date_to},
            "FieldNames": fields,
            "ReportName": f"kk_{args.type}_{args.date_from}_{args.date_to}",
            "ReportType": rtype,
            "DateRangeType": "CUSTOM_DATE",
            "Format": "TSV",
            "IncludeVAT": "YES",
            "IncludeDiscount": "NO",
        }
    }
    tsv = cli.direct_report(body)
    lines = tsv.splitlines()
    print("\n".join(lines[: args.limit + 1]))


def cmd_direct_add_negatives(cli, args):
    words = [w.strip() for w in re.split(r"[,;\n]+", args.words) if w.strip()]
    cur = cli.direct_call("campaigns", "get", {
        "SelectionCriteria": {"Ids": [args.campaign]},
        "FieldNames": ["Id", "Name", "NegativeKeywords"],
    })
    camps = cur.get("result", {}).get("Campaigns", [])
    if not camps:
        raise RuntimeError(f"Кампания {args.campaign} не найдена")
    existing = (camps[0].get("NegativeKeywords") or {}).get("Items", [])
    merged = list(dict.fromkeys(existing + words))
    added = [w for w in words if w not in existing]
    print(f"Кампания {args.campaign} («{camps[0]['Name']}»): было {len(existing)}, добавится {len(added)} -> итого {len(merged)}")
    if not args.confirm:
        print("[DRY-RUN] Повторите с --confirm для записи в Директ.")
        return
    res = cli.direct_call("campaigns", "update", {
        "Campaigns": [{"Id": args.campaign, "NegativeKeywords": {"Items": merged}}]
    })
    print("Обновлено:", json.dumps(res, ensure_ascii=False))


def cmd_direct_create_campaign(cli, args):
    spec = json.loads(Path(args.file).read_text(encoding="utf-8"))
    errs = validate_spec(spec)
    if errs:
        print("Ошибки валидации спецификации:")
        for e in errs:
            print("  -", e)
        return 1

    print(f"Спецификация валидна: «{spec['name']}» | сеть={spec.get('network', 'SEARCH')} | групп={len(spec.get('groups', []))} | быстрых ссылок={len(spec.get('sitelinks', []))}")
    if not args.confirm:
        print("[DRY-RUN] Изменения в Директ не отправлены. Добавьте --confirm для выгрузки ЧЕРНОВИКА (0 ₽ расхода).")
        return 0

    # 1. Быстрые ссылки
    sl_id = None
    if spec.get("sitelinks"):
        sl_items = [
            {"Title": s["title"], "Href": s["href"], "Description": s.get("description", "")}
            for s in spec["sitelinks"]
        ]
        sl_res = cli.direct_call("sitelinks", "add", {"SitelinksSets": [{"Sitelinks": sl_items}]})
        sl_id = sl_res["result"]["AddResults"][0]["Id"]
        print(f"✓ SitelinkSet создан: {sl_id}")

    # 2. Кампания (строго DRAFT / SERVING_OFF для РСЯ на поиске)
    net_strategy = "SERVING_OFF" if spec.get("network", "SEARCH") == "SEARCH" else "MAXIMUM_COVERAGE"
    camp_obj = {
        "Name": spec["name"],
        "StartDate": spec.get("start_date", time.strftime("%Y-%m-%d")),
        "DailyBudget": {"Amount": int(float(spec.get("daily_budget_rub", 2000)) * 1_000_000), "Mode": "STANDARD"},
        "NegativeKeywords": {"Items": spec.get("negatives", [])},
        "TextCampaign": {
            "BiddingStrategy": {
                "Search": {"BiddingStrategyType": "HIGHEST_POSITION"},
                "Network": {"BiddingStrategyType": net_strategy},
            },
            "CounterIds": {"Items": [int(spec.get("metrika_counter", cli.metrika_counter))]},
            "Settings": [
                {"Option": "ADD_METRICA_TAG", "Value": "YES"},
                {"Option": "ADD_OPENSTAT_TAG", "Value": "NO"},
                {"Option": "ENABLE_AREA_OF_INTEREST_TARGETING", "Value": spec.get("area_of_interest", "NO")},
            ],
        },
    }
    c_res = cli.direct_call("campaigns", "add", {"Campaigns": [camp_obj]})
    cid = c_res["result"]["AddResults"][0]["Id"]
    print(f"✓ Кампания-черновик создана: ID={cid}")

    # 3. Обязательные корректировки: AGE_0_17 = -100%, SmartTV = -100%
    try:
        cli.direct_call("bidmodifiers", "add", {
            "BidModifiers": [
                {"CampaignId": cid, "DemographicsAdjustment": {"Age": "AGE_0_17", "BidModifier": 0}},
                {"CampaignId": cid, "SmartTvAdjustment": {"BidModifier": 0}},
            ]
        })
        print("✓ Обязательные корректировки (AGE_0_17 -100%, SmartTV -100%) добавлены")
    except Exception as e:
        print("! Предупреждение по bidmodifiers:", e)

    # 4. Группы, ключи и объявления (строго в черновик — НЕ отправляем на модерацию!)
    for grp in spec.get("groups", []):
        g_obj = {
            "Name": grp["name"],
            "CampaignId": cid,
            "RegionIds": grp.get("regions", [14, 10819]),
        }
        if grp.get("negatives"):
            g_obj["NegativeKeywords"] = {"Items": grp["negatives"]}
        g_res = cli.direct_call("adgroups", "add", {"AdGroups": [g_obj]})
        gid = g_res["result"]["AddResults"][0]["Id"]

        bid_micros = int(float(grp.get("bid_rub", spec.get("default_bid_rub", 35))) * 1_000_000)
        kw_objs = [{"Keyword": k, "AdGroupId": gid, "Bid": bid_micros} for k in grp.get("keywords", [])]
        if kw_objs:
            cli.direct_call("keywords", "add", {"Keywords": kw_objs})

        ad_objs = []
        for ad in grp.get("ads", []):
            ta = {
                "Title": ad["title"],
                "Title2": ad.get("title2", ""),
                "Text": ad["text"],
                "Href": ad["href"],
                "Mobile": "NO",
            }
            if ad.get("display_url_path"):
                ta["DisplayUrlPath"] = ad["display_url_path"]
            if sl_id:
                ta["SitelinkSetId"] = sl_id
            ad_objs.append({"AdGroupId": gid, "TextAd": ta})
        if ad_objs:
            cli.direct_call("ads", "add", {"Ads": ad_objs})
        print(f"  ✓ Группа «{grp['name']}» (ID={gid}): ключей {len(kw_objs)}, объявлений {len(ad_objs)}")

    print(f"ГОТОВО. Кампания ID={cid} сохранена в ЧЕРНОВИКАХ (0 ₽ расхода). Запустите вручную после проверки.")
    return 0


def cmd_export_commander(args):
    spec = json.loads(Path(args.file).read_text(encoding="utf-8"))
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter="\t")
        w.writerow(["Кампания", "Группа", "Фраза", "Заголовок 1", "Заголовок 2", "Текст", "Ссылка", "Отображаемая ссылка", "Регионы"])
        for grp in spec.get("groups", []):
            regs = ",".join(map(str, grp.get("regions", [14, 10819])))
            ad = (grp.get("ads") or [{}])[0]
            for kw in grp.get("keywords", []):
                w.writerow([spec["name"], grp["name"], kw, ad.get("title", ""), ad.get("title2", ""), ad.get("text", ""), ad.get("href", ""), ad.get("display_url_path", ""), regs])
    print(f"Экспорт для Директ Коммандера сохранён: {out}")


def main():
    p = argparse.ArgumentParser(prog="karkas-ads", description="CLI контекстной рекламы «Каркас Комфорт»")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("check", help="Проверить Вордстат, Директ и Метрику")

    p_ws = sub.add_parser("wordstat", help="Парсинг Яндекс Вордстата")
    ws_sub = p_ws.add_subparsers(dest="ws_cmd", required=True)
    p_wt = ws_sub.add_parser("top", help="Топ запросов по одной фразе")
    p_wt.add_argument("--phrase", required=True)
    p_wt.add_argument("--regions", default="14,10819")
    p_wt.add_argument("--limit", type=int, default=100)
    p_wt.add_argument("--min-freq", type=int, default=1)

    p_wb = ws_sub.add_parser("batch", help="Пакетный парсинг из файла масок")
    p_wb.add_argument("--file", required=True)
    p_wb.add_argument("--regions", default="14,10819")
    p_wb.add_argument("--limit", type=int, default=200)
    p_wb.add_argument("--min-freq", type=int, default=5)
    p_wb.add_argument("--stop-words", default=None)
    p_wb.add_argument("--delay", type=float, default=0.5)
    p_wb.add_argument("--out", required=True)

    p_m = sub.add_parser("metrika", help="Яндекс Метрика API")
    m_sub = p_m.add_subparsers(dest="m_cmd", required=True)
    m_sub.add_parser("info")
    m_sub.add_parser("goals")
    p_mr = m_sub.add_parser("report")
    p_mr.add_argument("--from", dest="date_from", required=True)
    p_mr.add_argument("--to", dest="date_to", required=True)
    p_mr.add_argument("--metrics", default="ym:s:visits,ym:s:users,ym:s:bounceRate")
    p_mr.add_argument("--dimensions", default="ym:s:UTMSource,ym:s:UTMCampaign")
    p_mr.add_argument("--limit", type=int, default=100)

    p_d = sub.add_parser("direct", help="Яндекс Директ API v5/v501")
    d_sub = p_d.add_subparsers(dest="d_cmd", required=True)
    d_sub.add_parser("campaigns")
    p_dg = d_sub.add_parser("groups")
    p_dg.add_argument("--campaign", type=int, required=True)
    p_dk = d_sub.add_parser("keywords")
    p_dk.add_argument("--campaign", type=int, required=True)
    p_da = d_sub.add_parser("ads")
    p_da.add_argument("--campaign", type=int, required=True)
    p_dr = d_sub.add_parser("report")
    p_dr.add_argument("--type", choices=["CAMPAIGN", "SEARCH_QUERY", "PLACEMENTS"], required=True)
    p_dr.add_argument("--from", dest="date_from", required=True)
    p_dr.add_argument("--to", dest="date_to", required=True)
    p_dr.add_argument("--limit", type=int, default=200)

    p_dn = d_sub.add_parser("add-negatives")
    p_dn.add_argument("--campaign", type=int, required=True)
    p_dn.add_argument("--words", required=True)
    p_dn.add_argument("--confirm", action="store_true")

    p_dc = d_sub.add_parser("create-campaign")
    p_dc.add_argument("--file", required=True)
    p_dc.add_argument("--confirm", action="store_true")

    p_de = d_sub.add_parser("export-commander")
    p_de.add_argument("--file", required=True)
    p_de.add_argument("--out", required=True)

    args = p.parse_args()
    if args.cmd == "direct" and args.d_cmd == "export-commander":
        return cmd_export_commander(args) or 0

    cli = YandexClient(load_env())
    if args.cmd == "check":
        return cmd_check(cli, args)
    if args.cmd == "wordstat":
        if args.ws_cmd == "top":
            return cmd_wordstat_top(cli, args) or 0
        return cmd_wordstat_batch(cli, args) or 0
    if args.cmd == "metrika":
        if args.m_cmd == "info":
            return cmd_metrika_info(cli, args) or 0
        if args.m_cmd == "goals":
            return cmd_metrika_goals(cli, args) or 0
        return cmd_metrika_report(cli, args) or 0
    if args.cmd == "direct":
        if args.d_cmd == "campaigns":
            return cmd_direct_campaigns(cli, args) or 0
        if args.d_cmd == "groups":
            return cmd_direct_groups(cli, args) or 0
        if args.d_cmd == "keywords":
            return cmd_direct_keywords(cli, args) or 0
        if args.d_cmd == "ads":
            return cmd_direct_ads(cli, args) or 0
        if args.d_cmd == "report":
            return cmd_direct_report(cli, args) or 0
        if args.d_cmd == "add-negatives":
            return cmd_direct_add_negatives(cli, args) or 0
        if args.d_cmd == "create-campaign":
            return cmd_direct_create_campaign(cli, args) or 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
