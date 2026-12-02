export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface BankOption {
  code: string;
  name: string;
}

export interface PayoutAccountPayload {
  bankCode: string;
  bankName: string;
  /** Exactly 10 digits (NUBAN). */
  accountNumber: string;
}

export type DayHours = { open: string; close: string }[];

export interface OpeningHours {
  mon?: DayHours;
  tue?: DayHours;
  wed?: DayHours;
  thu?: DayHours;
  fri?: DayHours;
  sat?: DayHours;
  sun?: DayHours;
}
