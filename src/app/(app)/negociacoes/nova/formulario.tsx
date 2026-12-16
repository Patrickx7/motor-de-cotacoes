"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { Campo } from "@/components/ui/campo";
import { estiloBotao, estiloCampo } from "@/components/ui/estilos";
import {
  buscarAnos,
  buscarMarcas,
  buscarModelos,
  buscarVeiculo,
  ErroFipe,
  type OpcaoFipe,
  type TipoVeiculo,
} from "@/lib/fipe";
import { formatarCelular, formatarCentavos } from "@/lib/formatos";
import { criarNegociacao } from "./acoes";
import type { CampoNovaNegociacao, EstadoNovaNegociacao } from "./esquema";

const inicial: EstadoNovaNegociacao = { erros: {}, mensagem: null };

const TIPOS: { valor: TipoVeiculo; rotulo: string }[] = [
  { valor: "carro", rotulo: "Carro" },
  { valor: "moto", rotulo: "Moto" },
  { valor: "caminhao", rotulo: "Caminhão" },
];

const NOMES_UF: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AM: "Amazonas", AP: "Amapá", BA: "Bahia", CE: "Ceará",
  DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MG: "Minas Gerais",
  MS: "Mato Grosso do Sul", MT: "Mato Grosso", PA: "Pará", PB: "Paraíba", PE: "Pernambuco",
  PI: "Piauí", PR: "Paraná", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RO: "Rondônia",
  RR: "Roraima", RS: "Rio Grande do Sul", SC: "Santa Catarina", SE: "Sergipe", SP: "São Paulo",
  TO: "Tocantins",
};

const semReais = (centavos: number) => formatarCentavos(centavos).replace("R$ ", "");

function Secao({ numero, titulo, children }: { numero: string; titulo: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-prata-200 py-8 first-of-type:border-t-0 first-of-type:pt-0 lg:grid-cols-[12rem_1fr]">
      <h2 className="flex items-baseline gap-3 text-lg font-semibold text-marinho-950">
        <span className="text-sm font-semibold text-dourado-600 tabular-nums">{numero}</span>
        {titulo}
      </h2>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function FormularioNovaNegociacao({ ufs }: { ufs: string[] }) {
  const [estado, acao, enviando] = useActionState(criarNegociacao, inicial);
  const erro = (campo: CampoNovaNegociacao) => estado.erros[campo];
  const invalido = (campo: CampoNovaNegociacao) => (estado.erros[campo] ? true : undefined);

  // Cliente
  const [nome, setNome] = useState("");
  const [celular, setCelular] = useState("");
  const [email, setEmail] = useState("");

  // Veículo
  const [tipo, setTipo] = useState<TipoVeiculo>("carro");
  const [placa, setPlaca] = useState("");
  const [uf, setUf] = useState(ufs.length === 1 ? ufs[0] : "");
  const [manual, setManual] = useState(false);

  // Busca na FIPE: marca → modelo → ano → valor.
  const [marcas, setMarcas] = useState<OpcaoFipe[]>([]);
  const [modelos, setModelos] = useState<OpcaoFipe[]>([]);
  const [anos, setAnos] = useState<OpcaoFipe[]>([]);
  const [codMarca, setCodMarca] = useState("");
  const [textoModelo, setTextoModelo] = useState("");
  const [codAno, setCodAno] = useState("");
  const [buscando, setBuscando] = useState<string | null>(null);
  const [erroFipe, setErroFipe] = useState<string | null>(null);
  const [referencia, setReferencia] = useState<string | null>(null);

  // O que vai para o servidor (preenchido pela FIPE ou digitado).
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ano, setAno] = useState("");
  const [valor, setValor] = useState("");
  const [codigoFipe, setCodigoFipe] = useState("");

  async function consultar<T>(o_que: string, pedido: () => Promise<T>): Promise<T | null> {
    setBuscando(o_que);
    setErroFipe(null);
    try {
      return await pedido();
    } catch (e) {
      setErroFipe(e instanceof ErroFipe ? e.message : "Erro ao consultar a FIPE. Digite os dados à mão.");
      return null;
    } finally {
      setBuscando(null);
    }
  }

  function limparVeiculo({ manterMarca = false } = {}) {
    if (!manterMarca) {
      setCodMarca("");
      setModelos([]);
    }
    setTextoModelo("");
    setAnos([]);
    setCodAno("");
    setMarca("");
    setModelo("");
    setAno("");
    setValor("");
    setCodigoFipe("");
    setReferencia(null);
  }

  // Marcas do tipo escolhido (ao abrir e quando o tipo muda).
  useEffect(() => {
    if (manual) return;
    let vivo = true;
    (async () => {
      const lista = await consultar("marcas", () => buscarMarcas(tipo));
      if (vivo && lista) setMarcas(lista);
    })();
    return () => {
      vivo = false;
    };
  }, [tipo, manual]);

  async function escolherMarca(codigo: string) {
    limparVeiculo({ manterMarca: true });
    setCodMarca(codigo);
    setModelos([]);
    if (!codigo) return;
    const lista = await consultar("modelos", () => buscarModelos(tipo, codigo));
    if (lista) setModelos(lista);
  }

  async function escolherModelo(texto: string) {
    setTextoModelo(texto);
    setAnos([]);
    setCodAno("");
    setValor("");
    setReferencia(null);
    const achado = modelos.find((m) => m.name === texto);
    if (!achado) return;
    const lista = await consultar("anos", () => buscarAnos(tipo, codMarca, achado.code));
    // Do mais novo para o mais antigo (zero km, código 32000, primeiro).
    if (lista) setAnos([...lista].sort((a, b) => parseInt(b.code) - parseInt(a.code)));
  }

  async function escolherAno(codigo: string) {
    setCodAno(codigo);
    setValor("");
    setReferencia(null);
    const achado = modelos.find((m) => m.name === textoModelo);
    if (!codigo || !achado) return;
    const v = await consultar("valor", () => buscarVeiculo(tipo, codMarca, achado.code, codigo));
    if (!v) return;
    setMarca(v.marca);
    setModelo(v.modelo);
    setAno(String(v.anoModelo));
    setValor(semReais(v.valorCentavos));
    setCodigoFipe(v.codigoFipe);
    setReferencia(v.mesReferencia);
  }

  function trocarModo() {
    limparVeiculo();
    setErroFipe(null);
    setManual((m) => !m);
  }

  const modeloAchado = modelos.some((m) => m.name === textoModelo);

  return (
    <form action={acao} noValidate>
      <Secao numero="01" titulo="Cliente">
        <Campo id="cliente_nome" rotulo="Nome" erro={erro("cliente_nome")} className="sm:col-span-2">
          <input
            id="cliente_nome"
            name="cliente_nome"
            autoComplete="off"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            aria-invalid={invalido("cliente_nome")}
            className={estiloCampo}
          />
        </Campo>
        <Campo id="cliente_celular" rotulo="Celular (WhatsApp)" erro={erro("cliente_celular")}>
          <input
            id="cliente_celular"
            name="cliente_celular"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="(11) 98765-4321"
            value={celular}
            onChange={(e) => setCelular(formatarCelular(e.target.value))}
            aria-invalid={invalido("cliente_celular")}
            className={estiloCampo}
          />
        </Campo>
        <Campo id="cliente_email" rotulo="E-mail" opcional erro={erro("cliente_email")}>
          <input
            id="cliente_email"
            name="cliente_email"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={invalido("cliente_email")}
            className={estiloCampo}
          />
        </Campo>
      </Secao>

      <Secao numero="02" titulo="Veículo">
        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-sm font-medium text-marinho-800">Tipo</legend>
          <div className="inline-flex rounded-lg border border-prata-300 bg-white p-1">
            {TIPOS.map((t) => (
              <label
                key={t.valor}
                className={`cursor-pointer rounded-md px-4 py-2 text-sm font-medium transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-dourado-400 ${
                  tipo === t.valor ? "bg-marinho-950 text-white" : "text-marinho-700 hover:text-marinho-950"
                }`}
              >
                <input
                  type="radio"
                  name="veiculo_tipo"
                  value={t.valor}
                  checked={tipo === t.valor}
                  onChange={() => {
                    setTipo(t.valor);
                    limparVeiculo();
                    setMarcas([]);
                  }}
                  className="sr-only"
                />
                {t.rotulo}
              </label>
            ))}
          </div>
        </fieldset>

        {manual ? (
          <>
            <Campo id="veiculo_marca" rotulo="Marca" erro={erro("veiculo_marca")} dica="Como na FIPE, ex.: VW - VolksWagen">
              <input
                id="veiculo_marca"
                name="veiculo_marca"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                aria-invalid={invalido("veiculo_marca")}
                className={estiloCampo}
              />
            </Campo>
            <Campo id="veiculo_modelo" rotulo="Modelo" erro={erro("veiculo_modelo")} dica="O nome completo da versão">
              <input
                id="veiculo_modelo"
                name="veiculo_modelo"
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                aria-invalid={invalido("veiculo_modelo")}
                className={estiloCampo}
              />
            </Campo>
            <Campo id="veiculo_ano_modelo" rotulo="Ano do modelo" erro={erro("veiculo_ano_modelo")}>
              <input
                id="veiculo_ano_modelo"
                name="veiculo_ano_modelo"
                inputMode="numeric"
                maxLength={4}
                value={ano}
                onChange={(e) => setAno(e.target.value.replace(/\D/g, ""))}
                aria-invalid={invalido("veiculo_ano_modelo")}
                className={estiloCampo}
              />
            </Campo>
          </>
        ) : (
          <>
            <Campo id="fipe_marca" rotulo="Marca" erro={erro("veiculo_marca")}>
              <select
                id="fipe_marca"
                value={codMarca}
                onChange={(e) => escolherMarca(e.target.value)}
                disabled={marcas.length === 0}
                aria-invalid={invalido("veiculo_marca")}
                className={estiloCampo}
              >
                <option value="">{buscando === "marcas" ? "Carregando marcas…" : "Escolha a marca"}</option>
                {marcas.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo
              id="fipe_modelo"
              rotulo="Modelo"
              erro={erro("veiculo_modelo")}
              dica={
                buscando === "modelos"
                  ? "Carregando modelos…"
                  : textoModelo && !modeloAchado
                    ? "Escolha um modelo da lista que aparece ao digitar."
                    : modelos.length
                      ? `${modelos.length} modelos: digite parte do nome`
                      : undefined
              }
            >
              <input
                id="fipe_modelo"
                list="lista-modelos"
                autoComplete="off"
                value={textoModelo}
                onChange={(e) => escolherModelo(e.target.value)}
                disabled={modelos.length === 0}
                aria-invalid={invalido("veiculo_modelo")}
                className={estiloCampo}
              />
              <datalist id="lista-modelos">
                {modelos.map((m) => (
                  <option key={m.code} value={m.name} />
                ))}
              </datalist>
            </Campo>
            <Campo id="fipe_ano" rotulo="Ano do modelo" erro={erro("veiculo_ano_modelo")}>
              <select
                id="fipe_ano"
                value={codAno}
                onChange={(e) => escolherAno(e.target.value)}
                disabled={anos.length === 0}
                aria-invalid={invalido("veiculo_ano_modelo")}
                className={estiloCampo}
              >
                <option value="">{buscando === "anos" ? "Carregando anos…" : "Escolha o ano"}</option>
                {anos.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.name.replace(/^32000/, "Zero km")}
                  </option>
                ))}
              </select>
            </Campo>
            <input type="hidden" name="veiculo_marca" value={marca} />
            <input type="hidden" name="veiculo_modelo" value={modelo} />
            <input type="hidden" name="veiculo_ano_modelo" value={ano} />
          </>
        )}

        <Campo
          id="veiculo_valor"
          rotulo="Valor FIPE"
          erro={erro("veiculo_valor")}
          dica={
            buscando === "valor"
              ? "Buscando o valor…"
              : referencia
                ? `Tabela FIPE de ${referencia}. Dá para corrigir se precisar.`
                : manual
                  ? "Em reais, ex.: 85.432,00"
                  : undefined
          }
        >
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-prata-500">R$</span>
            <input
              id="veiculo_valor"
              name="veiculo_valor"
              inputMode="decimal"
              autoComplete="off"
              value={valor}
              onChange={(e) => setValor(e.target.value.replace(/[^\d.,]/g, ""))}
              aria-invalid={invalido("veiculo_valor")}
              className={`${estiloCampo} pl-10 tabular-nums`}
            />
          </div>
        </Campo>
        <input type="hidden" name="veiculo_codigo_fipe" value={manual ? "" : codigoFipe} />

        <p className="text-sm sm:col-span-2">
          {erroFipe && <span className="mr-2 text-red-700">{erroFipe}</span>}
          <button type="button" onClick={trocarModo} className={estiloBotao.discreto}>
            {manual ? "Buscar na tabela FIPE" : "Não achou ou a FIPE não respondeu? Digitar à mão"}
          </button>
        </p>

        <Campo id="veiculo_placa" rotulo="Placa" opcional erro={erro("veiculo_placa")} dica="Zero km pode ficar sem placa">
          <input
            id="veiculo_placa"
            name="veiculo_placa"
            autoComplete="off"
            maxLength={8}
            placeholder="ABC1D23"
            value={placa}
            onChange={(e) => setPlaca(e.target.value.toUpperCase())}
            aria-invalid={invalido("veiculo_placa")}
            className={`${estiloCampo} uppercase`}
          />
        </Campo>
        <Campo id="veiculo_uf" rotulo="Estado onde circula" erro={erro("veiculo_uf")} dica="Define a regional e a tabela de preço">
          <select
            id="veiculo_uf"
            name="veiculo_uf"
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            aria-invalid={invalido("veiculo_uf")}
            className={estiloCampo}
          >
            <option value="">Escolha o estado</option>
            {[...ufs].sort((a, b) => (NOMES_UF[a] ?? a).localeCompare(NOMES_UF[b] ?? b, "pt-BR")).map((sigla) => (
              <option key={sigla} value={sigla}>
                {NOMES_UF[sigla] ? `${NOMES_UF[sigla]} (${sigla})` : sigla}
              </option>
            ))}
          </select>
        </Campo>
      </Secao>

      <div className="flex flex-col-reverse items-stretch gap-3 border-t border-prata-200 pt-6 sm:flex-row sm:items-center sm:justify-end">
        {estado.mensagem && (
          <p role="alert" className="text-sm text-red-700 sm:mr-auto">
            {estado.mensagem}
          </p>
        )}
        <Link href="/" className={estiloBotao.secundario}>
          Cancelar
        </Link>
        <button type="submit" disabled={enviando} className={estiloBotao.primario}>
          {enviando ? "Salvando…" : "Salvar negociação"}
        </button>
      </div>
    </form>
  );
}
