"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Campo, Opcao } from "@/lib/entidades/campos";
import type { EstadoForm } from "@/lib/entidades/acoes";
import { enderecos } from "@/lib/entidades/enderecos";
import { MedicoPicker, type OpcaoMedico } from "./MedicoPicker";

export type Valores = Record<string, string | boolean>;

export function FormEntidade({
  campos,
  valores,
  acao,
  medicos,
  consultas,
  temDataAproximada,
  rotuloSalvar = "Salvar",
  children,
}: {
  campos: Campo[];
  valores: Valores;
  acao: (estado: EstadoForm, formData: FormData) => Promise<EstadoForm>;
  medicos: OpcaoMedico[];
  consultas: Opcao[];
  temDataAproximada: boolean;
  rotuloSalvar?: string;
  children?: React.ReactNode;
}) {
  const [estado, setEstado] = useState<EstadoForm>({});
  const [enviando, iniciar] = useTransition();
  const router = useRouter();
  const extras = campos.filter((c) => !c.essencial);
  const extrasPreenchidos = extras.some((c) => valores[c.nome]);
  const [mostrarMais, setMostrarMais] = useState(extrasPreenchidos);
  const erros = estado.erros ?? {};
  const algumErroEmExtra = extras.some((c) => erros[c.nome]);

  // Na consulta, o Local acompanha o médico: vem o endereço principal e os outros ficam a um toque.
  const temLocalDoMedico = campos.some((c) => c.tipo === "medico") && campos.some((c) => c.nome === "local");
  const enderecosDe = (id: string) => enderecos(medicos.find((m) => m.id === id)?.local);
  const [medicoId, setMedicoId] = useState(String(valores.medico_id ?? ""));
  // Registro novo chega sem "local"; na edição, o que está gravado (mesmo vazio) é mantido.
  const [local, setLocal] = useState(() => String(valores.local ?? enderecosDe(medicoId)[0] ?? ""));

  function trocarMedico(id: string) {
    // Só substitui o que está vazio ou veio do médico anterior; o que foi digitado fica.
    if (!local.trim() || enderecosDe(medicoId).includes(local.trim())) setLocal(enderecosDe(id)[0] ?? "");
    setMedicoId(id);
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    // Envio manual: o React não limpa o formulário quando a validação falha, e a navegação
    // acontece aqui mesmo, ainda que a revalidação desmonte este formulário.
    iniciar(async () => {
      const r = await acao(estado, fd);
      if (r.destino) router.push(r.destino);
      else setEstado(r);
    });
  }

  const renderizar = (c: Campo) => {
    const id = `campo-${c.nome}`;
    const erro = erros[c.nome];
    const valor = valores[c.nome];
    const comum = {
      id,
      name: c.nome,
      defaultValue: typeof valor === "string" ? valor : (c.padrao ?? ""),
      "aria-invalid": erro ? true : undefined,
      "aria-describedby": erro ? `${id}-erro` : c.ajuda ? `${id}-ajuda` : undefined,
      required: c.obrigatorio,
    };

    if (c.tipo === "medico") {
      return (
        <MedicoPicker
          key={c.nome}
          nome={c.nome}
          rotulo={c.rotulo}
          medicos={medicos}
          valorInicial={valor as string}
          erro={erro}
          aoMudar={temLocalDoMedico ? trocarMedico : undefined}
        />
      );
    }
    if (c.tipo === "condicional") {
      return <CampoCondicional key={c.nome} campo={c} valor={typeof valor === "string" ? valor : ""} erro={erro} />;
    }

    const doMedico = temLocalDoMedico && c.nome === "local";
    let controle: React.ReactNode;
    switch (c.tipo) {
      case "textoLongo":
        controle = <Textarea {...comum} rows={3} className="min-h-24" />;
        break;
      case "select":
      case "consulta": {
        const opcoes = c.tipo === "consulta" ? [{ valor: "", rotulo: "—" }, ...consultas] : (c.opcoes ?? []);
        controle = (
          <select {...comum} className="h-11 w-full rounded-lg border bg-background px-3">
            {opcoes.map((o) => (
              <option key={o.valor} value={o.valor}>{o.rotulo}</option>
            ))}
          </select>
        );
        break;
      }
      default: {
        const tipo = { data: "date", dataHora: "datetime-local", email: "email", tel: "tel", texto: "text" }[c.tipo] ?? "text";
        controle = doMedico ? (
          <Input
            {...comum}
            defaultValue={undefined}
            value={local}
            onChange={(e) => setLocal(e.target.value)}
            type={tipo}
            className="h-11"
          />
        ) : (
          <Input {...comum} type={tipo} className="h-11" />
        );
      }
    }

    return (
      <div key={c.nome} className="space-y-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          {c.rotulo}
          {c.obrigatorio && <span className="text-destructive"> *</span>}
        </label>
        {controle}
        {doMedico &&
          enderecosDe(medicoId)
            .filter((e) => e !== local.trim())
            .map((e) => (
              <Button
                key={e}
                type="button"
                variant="outline"
                onClick={() => setLocal(e)}
                className="h-auto w-full justify-start py-2 text-left whitespace-normal"
              >
                Usar: {e}
              </Button>
            ))}
        {c.ajuda && !erro && <p id={`${id}-ajuda`} className="text-xs text-muted-foreground">{c.ajuda}</p>}
        {erro && <p id={`${id}-erro`} className="text-sm text-destructive">{erro}</p>}
      </div>
    );
  };

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <div className="space-y-4 rounded-xl border bg-background p-4">
        {campos.filter((c) => c.essencial).map(renderizar)}
        {temDataAproximada && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="data_aproximada" defaultChecked={valores.data_aproximada === true} className="size-5" />
            Data aproximada (só sei o mês ou o ano)
          </label>
        )}
        {extras.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setMostrarMais((v) => !v)}
              aria-expanded={mostrarMais || algumErroEmExtra}
              className="flex items-center gap-1 text-sm font-medium text-primary"
            >
              <ChevronDown className={`size-4 transition-transform ${mostrarMais || algumErroEmExtra ? "rotate-180" : ""}`} />
              {mostrarMais || algumErroEmExtra ? "Mostrar menos" : "Mostrar mais"}
            </button>
            <div hidden={!(mostrarMais || algumErroEmExtra)} className="space-y-4">
              {extras.map(renderizar)}
            </div>
          </>
        )}
      </div>
      {children}
      {(estado.erro || erros.prescricoes) && (
        <p role="alert" className="text-sm text-destructive">{estado.erro ?? erros.prescricoes}</p>
      )}
      {Object.keys(erros).length > 0 && !estado.erro && (
        <p className="text-sm text-destructive">Confira os campos destacados.</p>
      )}
      <Button type="submit" className="h-12 w-full text-base sm:w-auto sm:px-8" disabled={enviando}>
        {enviando ? "Salvando…" : rotuloSalvar}
      </Button>
    </form>
  );
}

/** Caixa "Condicional": marcada, abre o texto da condição; desmarcada, a condição não é enviada (fica vazia). */
function CampoCondicional({ campo, valor, erro }: { campo: Campo; valor: string; erro?: string }) {
  const [marcado, setMarcado] = useState(valor !== "" || !!erro);
  const id = `campo-${campo.nome}`;
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="condicional"
          checked={marcado}
          onChange={(e) => setMarcado(e.target.checked)}
          className="size-5"
        />
        Condicional (só toma em certas situações)
      </label>
      {marcado && (
        <>
          <label htmlFor={id} className="text-sm font-medium">
            {campo.rotulo}
            <span className="text-destructive"> *</span>
          </label>
          <Input
            id={id}
            name={campo.nome}
            defaultValue={valor}
            autoFocus={valor === "" && !erro}
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? `${id}-erro` : campo.ajuda ? `${id}-ajuda` : undefined}
            className="h-11"
          />
          {campo.ajuda && !erro && <p id={`${id}-ajuda`} className="text-xs text-muted-foreground">{campo.ajuda}</p>}
          {erro && <p id={`${id}-erro`} className="text-sm text-destructive">{erro}</p>}
        </>
      )}
    </div>
  );
}
