import type { Datenanfrage, Datenprofil, Mitgliedschaft } from './app';

export type EnrichedMitgliedschaft = Mitgliedschaft & {
  union_auswahlName: string;
};

export type EnrichedDatenprofil = Datenprofil & {
  profil_unionName: string;
};

export type EnrichedDatenanfrage = Datenanfrage & {
  gewuenschte_unionsName: string;
};
