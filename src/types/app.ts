// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Datenanfrage {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    unternehmen_name?: string;
    ansprechpartner_vorname?: string;
    ansprechpartner_nachname?: string;
    unternehmen_email?: string;
    unternehmen_telefon?: string;
    unternehmen_branche?: LookupValue;
    gewuenschte_unions?: string; // applookup -> URL zu 'DataUnion' Record
    gewuenschte_datenkategorien?: LookupValue[];
    verwendungszweck?: string;
    preis_pro_datensatz?: number;
    mindest_datensaetze?: number;
    anfrage_zeitraum_von?: string; // Format: YYYY-MM-DD oder ISO String
    anfrage_zeitraum_bis?: string; // Format: YYYY-MM-DD oder ISO String
    anmerkungen?: string;
  };
}

export interface Datenprofil {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    profil_union?: string; // applookup -> URL zu 'DataUnion' Record
    aktivitaet_frequenz?: LookupValue;
    ausgaben_monatlich?: LookupValue;
    geraete_nutzung?: LookupValue[];
    bevorzugte_marken?: LookupValue[];
    kaufbereitschaft?: LookupValue;
    online_kauf_anteil?: LookupValue;
    daten_zeitraum_von?: string; // Format: YYYY-MM-DD oder ISO String
    daten_zeitraum_bis?: string; // Format: YYYY-MM-DD oder ISO String
    zusatzangaben?: string;
  };
}

export interface Mitgliedschaft {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    mitglied_vorname?: string;
    mitglied_nachname?: string;
    mitglied_email?: string;
    mitglied_geburtsjahr?: number;
    mitglied_geschlecht?: LookupValue;
    mitglied_bundesland?: LookupValue;
    mitglied_berufsfeld?: LookupValue;
    mitglied_interessen?: LookupValue[];
    union_auswahl?: string; // applookup -> URL zu 'DataUnion' Record
    einverstaendnis_daten?: boolean;
    einverstaendnis_datenschutz?: boolean;
  };
}

export interface DataUnion {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    union_name?: string;
    union_beschreibung?: string;
    union_kategorie?: LookupValue;
    union_zielregion?: LookupValue;
    union_datenkategorien?: LookupValue[];
    union_mindestmitglieder?: number;
    union_status?: LookupValue;
    union_kontakt_email?: string;
  };
}

export const APP_IDS = {
  DATENANFRAGE: '69cfd7c269b0be3d33e528a4',
  DATENPROFIL: '69cfd7c2a3c4579909fb9f8a',
  MITGLIEDSCHAFT: '69cfd7c10df3b04f4452957a',
  DATA_UNION: '69cfd7bc3bcb8fa73c365853',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'datenanfrage': {
    unternehmen_branche: [{ key: "konsumgueter_handel", label: "Konsumgüter & Handel" }, { key: "technologie_software", label: "Technologie & Software" }, { key: "gesundheit_pharma", label: "Gesundheit & Pharma" }, { key: "finanzdienstleistungen", label: "Finanzdienstleistungen" }, { key: "medien_werbung", label: "Medien & Werbung" }, { key: "automobil_mobilitaet", label: "Automobil & Mobilität" }, { key: "sport_freizeit", label: "Sport & Freizeit" }, { key: "versicherungen", label: "Versicherungen" }, { key: "marktforschung", label: "Marktforschung" }, { key: "sonstiges", label: "Sonstiges" }],
    gewuenschte_datenkategorien: [{ key: "kaufverhalten", label: "Kaufverhalten" }, { key: "aktivitaetsdaten", label: "Aktivitätsdaten" }, { key: "standortdaten", label: "Standortdaten" }, { key: "geraetenutzung", label: "Gerätenutzung" }, { key: "medienkonsum", label: "Medienkonsum" }, { key: "gesundheitsdaten", label: "Gesundheitsdaten" }, { key: "ernaehrungsgewohnheiten", label: "Ernährungsgewohnheiten" }, { key: "reiseverhalten", label: "Reiseverhalten" }, { key: "finanzverhalten", label: "Finanzverhalten" }, { key: "produktpraeferenzen", label: "Produktpräferenzen" }],
  },
  'datenprofil': {
    aktivitaet_frequenz: [{ key: "taeglich", label: "Täglich" }, { key: "vier_sechs_mal", label: "4–6 Mal" }, { key: "zwei_drei_mal", label: "2–3 Mal" }, { key: "einmal", label: "1 Mal" }, { key: "seltener", label: "Seltener" }],
    ausgaben_monatlich: [{ key: "unter_20", label: "Unter 20 €" }, { key: "zwanzig_fuenfzig", label: "20–50 €" }, { key: "fuenfzig_hundert", label: "50–100 €" }, { key: "hundert_zweihundert", label: "100–200 €" }, { key: "zweihundert_fuenfhundert", label: "200–500 €" }, { key: "ueber_fuenfhundert", label: "Über 500 €" }],
    geraete_nutzung: [{ key: "smartphone", label: "Smartphone" }, { key: "tablet", label: "Tablet" }, { key: "laptop_pc", label: "Laptop/PC" }, { key: "smartwatch", label: "Smartwatch" }, { key: "fitness_tracker", label: "Fitness-Tracker" }, { key: "smart_tv", label: "Smart-TV" }, { key: "spielkonsole", label: "Spielkonsole" }],
    bevorzugte_marken: [{ key: "premium_luxus", label: "Premium-/Luxusmarken" }, { key: "mittelklasse", label: "Mittelklasse-Marken" }, { key: "budget_discount", label: "Budget-/Discountmarken" }, { key: "nachhaltig_oeko", label: "Nachhaltige/Öko-Marken" }, { key: "regionalprodukte", label: "Regionalprodukte" }, { key: "eigenmarken", label: "Eigenmarken (Supermarkt)" }],
    kaufbereitschaft: [{ key: "early_adopter", label: "Early Adopter (kaufe sofort)" }, { key: "abwartend", label: "Abwartend (kaufe nach Reviews)" }, { key: "konservativ", label: "Konservativ (kaufe bewährte Produkte)" }, { key: "preisgetrieben", label: "Preisgetrieben (kaufe bei Angeboten)" }],
    online_kauf_anteil: [{ key: "fast_alles_online", label: "Fast alles online" }, { key: "ueberwiegend_online", label: "Überwiegend online" }, { key: "gemischt", label: "Gemischt" }, { key: "ueberwiegend_stationaer", label: "Überwiegend stationär" }, { key: "fast_alles_stationaer", label: "Fast alles stationär" }],
  },
  'mitgliedschaft': {
    mitglied_geschlecht: [{ key: "maennlich", label: "Männlich" }, { key: "weiblich", label: "Weiblich" }, { key: "divers", label: "Divers" }, { key: "keine_angabe", label: "Keine Angabe" }],
    mitglied_bundesland: [{ key: "bayern", label: "Bayern" }, { key: "baden_wuerttemberg", label: "Baden-Württemberg" }, { key: "berlin", label: "Berlin" }, { key: "brandenburg", label: "Brandenburg" }, { key: "bremen", label: "Bremen" }, { key: "hamburg", label: "Hamburg" }, { key: "hessen", label: "Hessen" }, { key: "mecklenburg_vorpommern", label: "Mecklenburg-Vorpommern" }, { key: "niedersachsen", label: "Niedersachsen" }, { key: "nordrhein_westfalen", label: "Nordrhein-Westfalen" }, { key: "rheinland_pfalz", label: "Rheinland-Pfalz" }, { key: "saarland", label: "Saarland" }, { key: "sachsen", label: "Sachsen" }, { key: "sachsen_anhalt", label: "Sachsen-Anhalt" }, { key: "schleswig_holstein", label: "Schleswig-Holstein" }, { key: "thueringen", label: "Thüringen" }],
    mitglied_berufsfeld: [{ key: "it_technologie", label: "IT & Technologie" }, { key: "gesundheit_medizin", label: "Gesundheit & Medizin" }, { key: "bildung_wissenschaft", label: "Bildung & Wissenschaft" }, { key: "handel_vertrieb", label: "Handel & Vertrieb" }, { key: "handwerk_produktion", label: "Handwerk & Produktion" }, { key: "finanzen_versicherungen", label: "Finanzen & Versicherungen" }, { key: "marketing_medien", label: "Marketing & Medien" }, { key: "oeffentlicher_dienst", label: "Öffentlicher Dienst" }, { key: "selbststaendig", label: "Selbstständig" }, { key: "student", label: "Student/in" }, { key: "rentner", label: "Rentner/in" }, { key: "sonstiges", label: "Sonstiges" }],
    mitglied_interessen: [{ key: "sport_outdoor", label: "Sport & Outdoor" }, { key: "technologie_gadgets", label: "Technologie & Gadgets" }, { key: "reisen", label: "Reisen" }, { key: "kochen_ernaehrung", label: "Kochen & Ernährung" }, { key: "mode_beauty", label: "Mode & Beauty" }, { key: "musik_kultur", label: "Musik & Kultur" }, { key: "nachhaltigkeit_umwelt", label: "Nachhaltigkeit & Umwelt" }, { key: "finanzen_investitionen", label: "Finanzen & Investitionen" }, { key: "familie_kinder", label: "Familie & Kinder" }, { key: "gaming", label: "Gaming" }],
  },
  'data_union': {
    union_kategorie: [{ key: "gesundheit_wellness", label: "Gesundheit & Wellness" }, { key: "mobilitaet_verkehr", label: "Mobilität & Verkehr" }, { key: "ernaehrung_lebensmittel", label: "Ernährung & Lebensmittel" }, { key: "technologie_elektronik", label: "Technologie & Elektronik" }, { key: "reise_tourismus", label: "Reise & Tourismus" }, { key: "mode_lifestyle", label: "Mode & Lifestyle" }, { key: "finanzen_versicherungen", label: "Finanzen & Versicherungen" }, { key: "bildung_karriere", label: "Bildung & Karriere" }, { key: "sport_fitness", label: "Sport & Fitness" }, { key: "sonstiges", label: "Sonstiges" }],
    union_zielregion: [{ key: "bayern", label: "Bayern" }, { key: "baden_wuerttemberg", label: "Baden-Württemberg" }, { key: "berlin", label: "Berlin" }, { key: "brandenburg", label: "Brandenburg" }, { key: "bremen", label: "Bremen" }, { key: "hamburg", label: "Hamburg" }, { key: "hessen", label: "Hessen" }, { key: "mecklenburg_vorpommern", label: "Mecklenburg-Vorpommern" }, { key: "niedersachsen", label: "Niedersachsen" }, { key: "nordrhein_westfalen", label: "Nordrhein-Westfalen" }, { key: "rheinland_pfalz", label: "Rheinland-Pfalz" }, { key: "saarland", label: "Saarland" }, { key: "sachsen", label: "Sachsen" }, { key: "sachsen_anhalt", label: "Sachsen-Anhalt" }, { key: "schleswig_holstein", label: "Schleswig-Holstein" }, { key: "thueringen", label: "Thüringen" }, { key: "deutschlandweit", label: "Deutschlandweit" }, { key: "international", label: "International" }],
    union_datenkategorien: [{ key: "kaufverhalten", label: "Kaufverhalten" }, { key: "aktivitaetsdaten", label: "Aktivitätsdaten" }, { key: "standortdaten", label: "Standortdaten" }, { key: "geraetenutzung", label: "Gerätenutzung" }, { key: "medienkonsum", label: "Medienkonsum" }, { key: "gesundheitsdaten", label: "Gesundheitsdaten" }, { key: "ernaehrungsgewohnheiten", label: "Ernährungsgewohnheiten" }, { key: "reiseverhalten", label: "Reiseverhalten" }, { key: "finanzverhalten", label: "Finanzverhalten" }, { key: "produktpraeferenzen", label: "Produktpräferenzen" }],
    union_status: [{ key: "in_gruendung", label: "In Gründung" }, { key: "aktiv", label: "Aktiv" }, { key: "pausiert", label: "Pausiert" }, { key: "geschlossen", label: "Geschlossen" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'datenanfrage': {
    'unternehmen_name': 'string/text',
    'ansprechpartner_vorname': 'string/text',
    'ansprechpartner_nachname': 'string/text',
    'unternehmen_email': 'string/email',
    'unternehmen_telefon': 'string/tel',
    'unternehmen_branche': 'lookup/select',
    'gewuenschte_unions': 'applookup/select',
    'gewuenschte_datenkategorien': 'multiplelookup/checkbox',
    'verwendungszweck': 'string/textarea',
    'preis_pro_datensatz': 'number',
    'mindest_datensaetze': 'number',
    'anfrage_zeitraum_von': 'date/date',
    'anfrage_zeitraum_bis': 'date/date',
    'anmerkungen': 'string/textarea',
  },
  'datenprofil': {
    'profil_union': 'applookup/select',
    'aktivitaet_frequenz': 'lookup/radio',
    'ausgaben_monatlich': 'lookup/select',
    'geraete_nutzung': 'multiplelookup/checkbox',
    'bevorzugte_marken': 'multiplelookup/choice',
    'kaufbereitschaft': 'lookup/radio',
    'online_kauf_anteil': 'lookup/radio',
    'daten_zeitraum_von': 'date/date',
    'daten_zeitraum_bis': 'date/date',
    'zusatzangaben': 'string/textarea',
  },
  'mitgliedschaft': {
    'mitglied_vorname': 'string/text',
    'mitglied_nachname': 'string/text',
    'mitglied_email': 'string/email',
    'mitglied_geburtsjahr': 'number',
    'mitglied_geschlecht': 'lookup/radio',
    'mitglied_bundesland': 'lookup/select',
    'mitglied_berufsfeld': 'lookup/select',
    'mitglied_interessen': 'multiplelookup/checkbox',
    'union_auswahl': 'applookup/select',
    'einverstaendnis_daten': 'bool',
    'einverstaendnis_datenschutz': 'bool',
  },
  'data_union': {
    'union_name': 'string/text',
    'union_beschreibung': 'string/textarea',
    'union_kategorie': 'lookup/select',
    'union_zielregion': 'lookup/select',
    'union_datenkategorien': 'multiplelookup/checkbox',
    'union_mindestmitglieder': 'number',
    'union_status': 'lookup/radio',
    'union_kontakt_email': 'string/email',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateDatenanfrage = StripLookup<Datenanfrage['fields']>;
export type CreateDatenprofil = StripLookup<Datenprofil['fields']>;
export type CreateMitgliedschaft = StripLookup<Mitgliedschaft['fields']>;
export type CreateDataUnion = StripLookup<DataUnion['fields']>;