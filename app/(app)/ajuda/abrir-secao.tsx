"use client";

import { useEffect } from "react";

/** Abre a seção (<details>) indicada no endereço (#remedios), ao carregar e ao tocar num link do índice. */
export function AbrirSecaoDoEndereco() {
  useEffect(() => {
    const abrir = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const el = id ? document.getElementById(id) : null;
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
      }
    };
    // O clique cobre o mesmo link tocado de novo (sem hashchange) depois de a seção ser fechada.
    const aoClicar = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('a[href^="#"]')) requestAnimationFrame(abrir);
    };
    abrir();
    window.addEventListener("hashchange", abrir);
    document.addEventListener("click", aoClicar);
    return () => {
      window.removeEventListener("hashchange", abrir);
      document.removeEventListener("click", aoClicar);
    };
  }, []);
  return null;
}
