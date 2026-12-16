"use client";

import { useId, useMemo, useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { criarMedicoRapido } from "@/lib/entidades/acoes";
import { compararMedicos } from "@/lib/entidades/ordem-medicos";

export type OpcaoMedico = { id: string; nome: string; especialidade: string | null; local: string | null; favorito?: boolean };

const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export function MedicoPicker({
  nome,
  rotulo,
  medicos: iniciais,
  valorInicial,
  erro,
  aoMudar,
}: {
  nome: string;
  rotulo: string;
  medicos: OpcaoMedico[];
  valorInicial?: string;
  erro?: string;
  /** Avisa a troca de médico (vazio quando é retirado). */
  aoMudar?: (id: string) => void;
}) {
  const id = useId();
  const [medicos, setMedicos] = useState(iniciais);
  const [selecionado, setSelecionado] = useState<string>(valorInicial ?? "");
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState(false);
  const [falha, setFalha] = useState<string>();
  const [criando, iniciar] = useTransition();

  const atual = medicos.find((m) => m.id === selecionado);
  const filtrados = useMemo(() => {
    const q = normalizar(busca);
    return q ? medicos.filter((m) => normalizar(`${m.nome} ${m.especialidade ?? ""}`).includes(q)) : medicos;
  }, [busca, medicos]);
  const existeIgual = medicos.some((m) => normalizar(m.nome) === normalizar(busca));

  function selecionar(id: string) {
    setSelecionado(id);
    aoMudar?.(id);
  }

  function escolher(m: OpcaoMedico) {
    selecionar(m.id);
    setBusca("");
    setAberto(false);
  }

  function cadastrar() {
    setFalha(undefined);
    iniciar(async () => {
      const r = await criarMedicoRapido(busca);
      if ("erro" in r) return setFalha(r.erro);
      const novo = { ...r, especialidade: null, local: null };
      setMedicos((lista) => [...lista, novo].sort(compararMedicos));
      escolher(novo);
    });
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">{rotulo}</label>
      <input type="hidden" name={nome} value={selecionado} />
      {atual ? (
        <div className="flex h-11 items-center justify-between rounded-lg border bg-muted/40 px-3">
          <span data-testid={`${nome}-selecionado`}>{atual.nome}</span>
          <button
            type="button"
            onClick={() => selecionar("")}
            className="rounded p-1 text-muted-foreground hover:text-foreground"
            aria-label={`Trocar ${rotulo.toLowerCase()}`}
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Input
            id={id}
            value={busca}
            placeholder="Buscar ou cadastrar pelo nome"
            autoComplete="off"
            className="h-11"
            role="combobox"
            aria-expanded={aberto}
            aria-controls={`${id}-lista`}
            onFocus={() => setAberto(true)}
            onChange={(e) => {
              setBusca(e.target.value);
              setAberto(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
              if (e.key === "Escape") setAberto(false);
            }}
          />
          {aberto && (
            <ul id={`${id}-lista`} role="listbox" className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border bg-background shadow-md">
              {filtrados.map((m) => (
                <li key={m.id} role="option" aria-selected={false}>
                  <button type="button" onClick={() => escolher(m)} className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-muted">
                    <span>{m.nome}</span>
                    {m.especialidade && <span className="text-xs text-muted-foreground">{m.especialidade}</span>}
                  </button>
                </li>
              ))}
              {busca.trim() && !existeIgual && (
                <li role="option" aria-selected={false}>
                  <button
                    type="button"
                    onClick={cadastrar}
                    disabled={criando}
                    className="flex w-full items-center gap-2 border-t px-3 py-2.5 text-left text-primary hover:bg-muted"
                  >
                    <Plus className="size-4" aria-hidden /> Cadastrar “{busca.trim()}”
                  </button>
                </li>
              )}
              {filtrados.length === 0 && !busca.trim() && (
                <li className="px-3 py-2 text-sm text-muted-foreground">Nenhum médico cadastrado.</li>
              )}
            </ul>
          )}
        </div>
      )}
      {(falha || erro) && <p className="text-sm text-destructive">{falha ?? erro}</p>}
    </div>
  );
}
