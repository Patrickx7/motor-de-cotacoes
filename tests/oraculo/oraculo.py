# Oráculo independente: as regras do playbook (seção 7) escritas de novo, em Python,
# lendo o dados.json cru. Gera milhares de casos de borda (pontas de cada faixa,
# meio centavo, cupom, adicionais, adesão, vigência, empates de categoria) com o
# resultado esperado; tests/oraculo.test.ts compara com o motor em TypeScript.
# Duas implementações separadas, em linguagens diferentes: se uma errar, elas discordam.
# Os casos saem num arquivo temporário (têm preços, que não vão para o repositório).
# Uso: python oraculo.py <dados.json> <saida.json>
import json, sys, unicodedata, re, itertools, datetime
from decimal import Decimal, ROUND_HALF_UP

D = json.load(open(sys.argv[1], encoding="utf-8"))

def norm(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^A-Z0-9]", "", s.upper())

def meio_pra_cima(num, den):
    return int((Decimal(num) / Decimal(den)).quantize(Decimal(1), rounding=ROUND_HALF_UP))

CATS = {c["id"]: c for c in D["categorias"]}
ADIC = {a["id"]: a for a in D["adicionais"]}
SERV = {s["id"]: s for s in D["servicos"]}

def err(codigo):
    return {"status": "erro", "codigo": codigo}

def cotar(e):
    # validação mínima usada pelos casos
    if e.get("cupom_pct") is not None and e["cupom_pct"] not in (5, 10, 15):
        return err("entrada_invalida")
    for v in (e.get("adesoes") or {}).values():
        if not (isinstance(v, int) and v >= 0):
            return err("entrada_invalida")
    base = next((b for b in D["bases"] if b["id"] == e["base"]), None)
    if not base:
        return err("base_inexistente")
    uf = (e.get("uf") or "").strip().upper()
    if uf:
        reg = next((r for r in D["regionais"] if uf in [u.upper() for u in r["ufs"]]), None)
        if not reg:
            return err("uf_sem_regional")
    else:
        if len(base["regionais"]) != 1:
            return err("uf_obrigatoria")
        reg = next(r for r in D["regionais"] if r["id"] == base["regionais"][0])
    if reg["id"] not in base["regionais"]:
        return err("regional_fora_da_base")
    data = e["data"]
    serve = [t for t in D["tabelas"] if t["regional"] == reg["id"] and t["vigente_de"] <= data
             and (not t["vigente_ate"] or data <= t["vigente_ate"])]
    if not serve:
        return err("sem_tabela_vigente")
    tab = max(serve, key=lambda t: t["vigente_de"])

    def fora(motivo, cat, **extra):
        r = {"status": "fora_da_tabela", "regional": reg["id"], "tabela": tab["id"],
             "categoria": cat, "motivo": motivo,
             "teto_centavos": extra.get("teto"), "cobre_desde": extra.get("desde")}
        return r

    # R5–R8
    if e["tipo"] == "caminhao":
        cat = "caminhao"; marca_l = None
    else:
        possiveis = [c for c in D["categorias"] if c["tipo_veiculo"] == e["tipo"]]
        lista = D["listas_de_veiculos"][tab["lista_de_veiculos"]]
        mk, md = norm(e["marca"]), norm(e["modelo"])
        cands = []
        for c in possiveis:
            for m in lista.get(c["id"], []):
                if norm(m["marca"]) != mk:
                    continue
                if any(norm(v) == md for v in m["versoes"]):
                    cands.append((0, 0, c["desempate"], c["id"], m)); continue
                fams = [len(norm(f)) for f in m["familias"] if norm(f) and md.startswith(norm(f))]
                if fams:
                    cands.append((1, -max(fams), c["desempate"], c["id"], m))
        if not cands:
            return fora("nao_coberto", None)
        cands.sort(key=lambda x: x[:3])
        _, _, _, cat, marca_l = cands[0]
        am = marca_l.get("ano_minimo")
        if am is not None and e.get("ano_modelo") is not None and e["ano_modelo"] < am:
            return fora("ano_nao_coberto", cat, desde=am)
    faixas = [f for f in tab["faixas"] if f["categoria"] == cat]
    if not faixas:
        return fora("sem_faixa", cat)
    teto = max(f["fipe_ate_centavos"] for f in faixas)
    assert tab["teto_centavos"].get(cat) == teto, (tab["id"], cat)
    v = e["valor_fipe_centavos"]
    if v > teto:
        return fora("acima_do_teto", cat, teto=teto)
    fx = [f for f in faixas if f["fipe_de_centavos"] <= v <= f["fipe_ate_centavos"]]
    assert len(fx) <= 1, "faixas sobrepostas"
    if not fx:
        return fora("sem_faixa", cat)
    f = fx[0]
    planos = sorted([p for p in D["planos"] if isinstance(f["mensalidades"].get(p["id"]), int)
                     and reg["id"] in p["regionais"]], key=lambda p: p["ordem"])
    if not planos:
        return err("sem_plano_na_faixa")
    esc = e.get("plano")
    if esc and esc not in [p["id"] for p in planos]:
        return err("plano_indisponivel")
    adesao = f["adesao_centavos"] if f["adesao_centavos"] is not None else tab["adesao_padrao_centavos"]
    pa = f["participacao"]
    if pa["tipo"] == "fixa":
        part = {"tipo": "fixa", "bps": None, "valor_centavos": pa["centavos"]}
    else:
        part = {"tipo": "percentual", "bps": pa["bps"], "valor_centavos": meio_pra_cima(v * pa["bps"], 10000)}
    cupom = e.get("cupom_pct")
    out = []
    for p in planos:
        comp = p["composicao"].get(reg["id"], {"servicos": [], "adicionais": []})
        pedidos = set((e.get("adicionais") or {}).get(p["id"], []))
        ofer = comp["adicionais"]
        marc = [a for a in ofer if a["adicional"] in pedidos]
        for a, b in itertools.combinations(marc, 2):
            if b["adicional"] in ADIC[a["adicional"]]["conflita_com"] or a["adicional"] in ADIC[b["adicional"]]["conflita_com"]:
                return err("adicionais_conflitantes")
        orig = f["mensalidades"][p["id"]]
        soma = sum(a["preco_centavos"] for a in marc)
        final = meio_pra_cima((orig + soma) * (100 - cupom), 100) if cupom else orig + soma
        comb = (e.get("adesoes") or {}).get(p["id"])
        out.append({
            "plano": p["id"], "selecionado": esc == p["id"],
            "qtd_servicos": len(comp["servicos"]),
            "servicos": [{"texto": SERV[s["servico"]]["nome"] + (f" — {s['detalhe']}" if s.get("detalhe") else "")} for s in comp["servicos"]],
            "adicionais_oferecidos": [{"id": a["adicional"], "preco_centavos": a["preco_centavos"], "marcado": a["adicional"] in pedidos} for a in ofer],
            "adicionais_marcados": [a["adicional"] for a in marc],
            "mensalidade_original_centavos": orig, "adicionais_centavos": soma,
            "cupom_pct": cupom, "mensalidade_final_centavos": final,
            "adesao_original_centavos": adesao,
            "adesao_final_centavos": comb if comb is not None else adesao,
        })
    sel = next((x for x in out if x["selecionado"]), None)
    d0 = datetime.date.fromisoformat(data) + datetime.timedelta(days=7)
    return {"status": "ok", "regional": reg["id"], "tabela": tab["id"], "categoria": cat,
            "faixa": [f["fipe_de_centavos"], f["fipe_ate_centavos"]], "participacao": part,
            "cobra_rastreador": f["cobra_rastreador"], "cupom_pct": cupom, "plano_escolhido": esc,
            "adesao_original_centavos": adesao,
            "adesao_final_centavos": sel["adesao_final_centavos"] if sel else adesao,
            "planos": out, "valida_ate": d0.isoformat()}

# ---------------------------------------------------------------------------
# Geração dos casos
# ---------------------------------------------------------------------------
casos = []
def add(nome, e):
    casos.append({"nome": nome, "entrada": e, "esperado": cotar(e)})

DATA_DA_TABELA = {t["id"]: ("2026-09-25" if t["vigente_ate"] else "2026-12-14") for t in D["tabelas"]}

def veiculos_da_categoria(tab, cat):
    """Alguns veículos (por versão e por família) que o oráculo enquadra na categoria."""
    lista = D["listas_de_veiculos"][tab["lista_de_veiculos"]]
    tipo = CATS[cat]["tipo_veiculo"]
    achados, vistos = [], set()
    base_e = {"data": DATA_DA_TABELA[tab["id"]], "base": "ligados-internos", "uf": next(r for r in D["regionais"] if r["id"] == tab["regional"])["ufs"][0],
              "tipo": tipo, "valor_fipe_centavos": 1}
    for m in lista.get(cat, []):
        for v in m["versoes"][:3]:
            e = dict(base_e, marca=m["marca"], modelo=v, ano_modelo=2025)
            r = cotar(e)
            if r.get("categoria") == cat and ("versao", m["marca"]) not in vistos:
                vistos.add(("versao", m["marca"])); achados.append((m["marca"], v, m.get("ano_minimo")))
        for fam in m["familias"][:2]:
            modelo = fam + " Teste 1.0 Flex"
            e = dict(base_e, marca=m["marca"], modelo=modelo, ano_modelo=2025)
            r = cotar(e)
            if r.get("categoria") == cat and ("familia", m["marca"]) not in vistos:
                vistos.add(("familia", m["marca"])); achados.append((m["marca"], modelo, m.get("ano_minimo")))
        if len(achados) >= 6:
            break
    return achados

for tab in D["tabelas"]:
    reg = next(r for r in D["regionais"] if r["id"] == tab["regional"])
    data = DATA_DA_TABELA[tab["id"]]
    cats = sorted({f["categoria"] for f in tab["faixas"]}) + ["van"]
    for cat in cats:
        veics = veiculos_da_categoria(tab, cat)
        if not veics:
            print("sem veículo para", tab["id"], cat, file=sys.stderr); continue
        faixas = sorted([f for f in tab["faixas"] if f["categoria"] == cat], key=lambda f: f["fipe_de_centavos"])
        # buracos entre faixas
        for a, b in zip(faixas, faixas[1:]):
            if b["fipe_de_centavos"] != a["fipe_ate_centavos"] + 1:
                print("BURACO/SOBREPOSIÇÃO", tab["id"], cat, a["fipe_ate_centavos"], b["fipe_de_centavos"], file=sys.stderr)
        valores = set()
        for f in faixas:
            de, ate = f["fipe_de_centavos"], f["fipe_ate_centavos"]
            valores |= {de, min(de + 1, ate), max(ate - 1, de), ate}
            if f["participacao"]["tipo"] == "percentual":
                bps = f["participacao"]["bps"]
                # um valor que dá exatamente meio centavo e um logo abaixo
                for x in range(de, min(ate, de + 20000) + 1):
                    if (x * bps) % 10000 == 5000:
                        valores |= {x}; break
                for x in range(de, min(ate, de + 20000) + 1):
                    if (x * bps) % 10000 == 4900:
                        valores |= {x}; break
        if faixas:
            valores |= {max(f["fipe_ate_centavos"] for f in faixas) + 1, 999999999}
        else:
            valores |= {5000000}
        for i, v in enumerate(sorted(valores)):
            marca, modelo, am = veics[i % len(veics)]
            e = {"data": data, "base": "ligados-internos", "uf": reg["ufs"][i % len(reg["ufs"])],
                 "tipo": CATS[cat]["tipo_veiculo"], "marca": marca, "modelo": modelo,
                 "ano_modelo": 2025, "valor_fipe_centavos": v}
            add(f"{tab['id']} {cat} fipe={v}", e)
            # variações de cupom, adicionais, adesão e plano no mesmo valor
            r = casos[-1]["esperado"]
            if r["status"] == "ok":
                pls = [p["plano"] for p in r["planos"]]
                for cupom in (5, 10, 15):
                    todos = {p["plano"]: [a["id"] for a in p["adicionais_oferecidos"]] for p in r["planos"]}
                    um = {p["plano"]: [a["id"] for a in p["adicionais_oferecidos"]][cupom % 3: cupom % 3 + 1] for p in r["planos"]}
                    add(f"... cupom {cupom} com todos os adicionais", dict(e, cupom_pct=cupom, adicionais=todos, plano=pls[-1]))
                    add(f"... cupom {cupom} com um adicional e adesão 0/1", dict(e, cupom_pct=cupom, adicionais=um, plano=pls[0], adesoes={pls[0]: 0, pls[-1]: 1}))
                add("... adesão combinada alta, sem plano", dict(e, adesoes={p: 123456 for p in pls}))
                add("... adicional inexistente é ignorado", dict(e, adicionais={pls[0]: ["nao_existe"], "plano_fantasma": ["vidros_75"]}))
                add("... plano de outro tipo → indisponível", dict(e, plano="motocicleta" if "motocicleta" not in pls else "essencial"))
        # ano mínimo
        for marca, modelo, am in veics:
            if am:
                faixa = faixas[len(faixas) // 2] if faixas else None
                v = faixa["fipe_de_centavos"] if faixa else 5000000
                for ano in (am - 1, am, am + 1, None):
                    e = {"data": data, "base": "ligados-internos", "uf": reg["ufs"][0], "tipo": CATS[cat]["tipo_veiculo"],
                         "marca": marca, "modelo": modelo, "valor_fipe_centavos": v}
                    if ano is not None: e["ano_modelo"] = ano
                    add(f"{tab['id']} {cat} ano_minimo {am} ano={ano}", e)
                break

# Empates entre categorias (mesma versão em mais de uma categoria, ou famílias que servem em várias)
for tab in D["tabelas"]:
    lista = D["listas_de_veiculos"][tab["lista_de_veiculos"]]
    reg = next(r for r in D["regionais"] if r["id"] == tab["regional"])
    onde = {}
    for cat, marcas in lista.items():
        if CATS[cat]["tipo_veiculo"] != "carro": continue
        for m in marcas:
            for v in m["versoes"]:
                onde.setdefault((norm(m["marca"]), norm(v)), set()).add(cat)
    dup = [(k, c) for k, c in onde.items() if len(c) > 1][:25]
    for (mk, vv), cs in dup:
        marca = next(m["marca"] for cat in cs for m in lista[cat] if norm(m["marca"]) == mk)
        modelo = next(v for cat in cs for m in lista[cat] if norm(m["marca"]) == mk for v in m["versoes"] if norm(v) == vv)
        add(f"{tab['id']} empate de versão {sorted(cs)}", {"data": DATA_DA_TABELA[tab["id"]], "base": "ligados-internos", "uf": reg["ufs"][0],
            "tipo": "carro", "marca": marca, "modelo": modelo, "ano_modelo": 2025, "valor_fipe_centavos": 5000000})
    # família contida em outra família / versão começando por família de outra categoria
    n = 0
    for cat, marcas in lista.items():
        if CATS[cat]["tipo_veiculo"] != "carro": continue
        for m in marcas:
            for v in m["versoes"]:
                nv = norm(v)
                outras = [c2 for c2, ms in lista.items() if c2 != cat and CATS[c2]["tipo_veiculo"] == "carro"
                          for m2 in ms if norm(m2["marca"]) == norm(m["marca"]) for f in m2["familias"] if norm(f) and nv.startswith(norm(f))]
                if outras and n < 40:
                    n += 1
                    add(f"{tab['id']} versão em {cat} que também começa por família de {outras}", {"data": DATA_DA_TABELA[tab["id"]], "base": "ligados-internos",
                        "uf": reg["ufs"][0], "tipo": "carro", "marca": m["marca"].lower(), "modelo": v.lower() + " ", "ano_modelo": 2025, "valor_fipe_centavos": 5000000})

# Vigência: datas nas pontas
for data in ("2026-09-17", "2026-09-18", "2026-09-29", "2026-09-30", "2026-10-01", "2030-01-01"):
    for uf in ("SP", "pr", " ba "):
        add(f"vigência {data} {uf}", {"data": data, "base": "ligados-internos", "uf": uf, "tipo": "carro", "marca": "Hyundai",
            "modelo": "Creta Attitude 1.6 16V Flex Aut.", "ano_modelo": 2018, "valor_fipe_centavos": 7782900})

# Regional e base
for base in ("nao-existe", "ligados-internos", "parceiros-b"):
    for uf in ("XX", "", None, "sp", "Df"):
        e = {"data": "2026-12-14", "base": base, "tipo": "carro", "marca": "Hyundai",
             "modelo": "Creta Attitude 1.6 16V Flex Aut.", "ano_modelo": 2018, "valor_fipe_centavos": 7782900}
        if uf is not None: e["uf"] = uf
        add(f"base {base} uf {uf!r}", e)

# Caminhão e cupom inválido
for uf in ("SP", "AM"):
    add(f"caminhão {uf}", {"data": "2026-12-14", "base": "ligados-internos", "uf": uf, "tipo": "caminhao", "marca": "Scania",
        "modelo": "R 450", "ano_modelo": 1990, "valor_fipe_centavos": 50000000})
for c in (0, 20, 7):
    add(f"cupom {c}", {"data": "2026-12-14", "base": "ligados-internos", "uf": "SP", "tipo": "carro", "marca": "Hyundai",
        "modelo": "Creta Attitude 1.6 16V Flex Aut.", "ano_modelo": 2018, "valor_fipe_centavos": 7782900, "cupom_pct": c})

json.dump({"casos": casos}, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)
from collections import Counter
print(len(casos), "casos;", Counter(c["esperado"]["status"] + ":" + str(c["esperado"].get("codigo") or c["esperado"].get("motivo") or "") for c in casos))
