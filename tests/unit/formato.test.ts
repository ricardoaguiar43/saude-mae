import { describe, expect, it } from "vitest";
import { deInputDataHora, formatarDataHora, inicioDoDiaSP, paraInputDataHora } from "@/lib/formato";

describe("fuso de São Paulo", () => {
  it("usa -03:00 hoje e -02:00 no horário de verão antigo", () => {
    expect(deInputDataHora("2026-11-20T10:30")).toBe("2026-11-20T10:30:00-03:00");
    expect(deInputDataHora("2019-01-15T10:30")).toBe("2019-01-15T10:30:00-02:00");
    expect(inicioDoDiaSP("2019-01-01")).toBe("2019-01-01T00:00:00-02:00");
    expect(inicioDoDiaSP("2019-07-01")).toBe("2019-07-01T00:00:00-03:00");
  });

  it("ida e volta do campo datetime-local preserva o horário local", () => {
    for (const v of ["2026-11-20T10:30", "2018-12-25T23:59", "2015-02-10T00:00"]) {
      expect(paraInputDataHora(deInputDataHora(v))).toBe(v);
    }
    expect(formatarDataHora("2019-01-15T12:30:00Z")).toBe("15/01/2019 10:30");
  });
});
