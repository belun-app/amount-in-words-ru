/**
 * Сумма прописью: amounts and numbers in Russian words, with grammatical cases, kopecks, VAT and
 * the way back to digits. Values stay decimal strings throughout, and a value that cannot be
 * written exactly is refused rather than rounded.
 */

import {
  type CurrencyCode,
  MAX_INTEGER_DIGITS,
  type NumberToWordsResult,
  applyTextCase,
  contractLine,
  currencyMinorDigits,
  numberToWords,
  ruWordsToNumber,
  vatInWords,
} from "./engine/convert/number-to-words-converter.js";

/** ISO 4217 codes of the supported currencies. */
export const CURRENCIES = [
  "RUB",
  "BYN",
  "KZT",
  "UAH",
  "KGS",
  "UZS",
  "USD",
  "EUR",
  "GBP",
  "CHF",
  "CNY",
  "JPY",
  "INR",
  "PKR",
  "BDT",
  "AED",
  "SAR",
  "QAR",
  "KWD",
  "BHD",
  "OMR",
  "ZAR",
  "NGN",
  "KES",
  "PHP",
] as const;

export type Currency = (typeof CURRENCIES)[number];

/** Именительный, родительный, дательный, винительный, творительный, предложный. */
export type GrammaticalCase = "nom" | "gen" | "dat" | "acc" | "ins" | "prep";

/** "sentence": first letter upper case. */
export type LetterCase = "sentence" | "lower" | "upper";

/** A value to spell out. Strings may use a comma or a point and spaces between groups. */
export type Amount = number | string | bigint;

export interface AmountOptions {
  /** "RUB" by default. */
  currency?: Currency;
  /** Grammatical case of the whole phrase, "nom" by default. */
  case?: GrammaticalCase;
  /** "sentence" by default. */
  letterCase?: LetterCase;
  /** Kopecks in digits with «00» (default), or in digits without «00 копеек». */
  minor?: "digits" | "omit-zero";
}

export interface AmountInWordsOptions extends Omit<AmountOptions, "minor"> {
  /** As in `AmountOptions`, or "words": kopecks in words, left out when there are none. */
  minor?: "digits" | "omit-zero" | "words";
}

export interface VatOptions extends AmountOptions {
  /** A whole per cent from 1 to 99. */
  rate: number;
  /** "included" (default): the amount contains the tax. "added": the tax comes on top. */
  mode?: "included" | "added";
}

export interface VatAmount {
  /** Decimal strings in the currency's precision: "1011.93". net + vat = gross. */
  net: string;
  vat: string;
  gross: string;
  /** «…, в том числе НДС 22% — …» */
  text: string;
}

export interface NumberOptions {
  /** "nom" by default. */
  case?: GrammaticalCase;
  /** "lower" by default. */
  letterCase?: LetterCase;
}

/**
 * - `format`: not a number, or written in a way that can be read more than one way;
 * - `unsafe`: a JavaScript number that may already have lost digits, pass a string or a bigint;
 * - `precision`: more decimal places than the currency has;
 * - `too-big`: more digits before the decimal point than there are names for;
 * - `option`: an option value that is not supported;
 * - `words`: text that does not read as an amount.
 */
export type AmountErrorCode = "format" | "unsafe" | "precision" | "too-big" | "option" | "words";

export class AmountError extends Error {
  override readonly name = "AmountError";
  readonly code: AmountErrorCode;

  constructor(code: AmountErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** Significant decimal digits that a double always keeps. */
const SAFE_DIGITS = 15;
/** Decimal places that have names: up to стоквинтиллионных. */
const MAX_DECIMALS = 20;
const SPACES = "[ \\u00a0\\u2009\\u202f]";
const DECIMAL = new RegExp(`^([-−–]?)(\\d+|\\d{1,3}(?:${SPACES}\\d{3})+)(?:[.,](\\d+))?$`);

function option<T extends string>(
  value: T | undefined,
  allowed: readonly T[],
  fallback: T,
  name: string,
): T {
  if (value === undefined) return fallback;
  if (allowed.includes(value)) return value;
  throw new AmountError(
    "option",
    `Параметр ${name}: значение «${String(value)}» не поддерживается.`,
  );
}

/** The value as "-1234.56", every digit kept; throws when that is not possible. */
function exactDecimal(value: Amount, maxDecimals: number): string {
  let text: string;
  if (typeof value === "bigint") text = String(value);
  else if (typeof value === "string") text = value.trim();
  else if (typeof value === "number") {
    text = String(value);
    if (!Number.isFinite(value)) throw new AmountError("format", `«${text}» — не число.`);
    const digits = text.replace(/[-.]/g, "").replace(/^0+/, "");
    const exact = Number.isInteger(value)
      ? Number.isSafeInteger(value)
      : !text.includes("e") && digits.length <= SAFE_DIGITS;
    if (!exact) {
      throw new AmountError(
        "unsafe",
        `Число ${text} могло потерять точность: передайте строку или bigint.`,
      );
    }
  } else {
    throw new AmountError("format", "Ожидается число, строка или bigint.");
  }
  const match = DECIMAL.exec(text);
  if (!match) throw new AmountError("format", `«${text}» не читается как число.`);
  const integer = match[2].replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  const fraction = match[3] ?? "";
  if (integer.length > MAX_INTEGER_DIGITS) {
    throw new AmountError(
      "too-big",
      `В целой части «${text}» больше ${MAX_INTEGER_DIGITS} цифр, названий для них нет.`,
    );
  }
  if (fraction.length > maxDecimals) {
    throw new AmountError(
      "precision",
      `В «${text}» больше ${maxDecimals} знаков после запятой: округлите значение сами.`,
    );
  }
  return (match[1] ? "-" : "") + integer + (fraction ? `.${fraction}` : "");
}

interface EngineOptions {
  lang: "ru";
  currency: CurrencyCode;
  ruCase: GrammaticalCase;
  omitZeroMinor: boolean;
}

interface Prepared {
  input: string;
  engine: EngineOptions;
  letterCase: LetterCase;
}

const CASES: readonly GrammaticalCase[] = ["nom", "gen", "dat", "acc", "ins", "prep"];
const LETTER_CASES: readonly LetterCase[] = ["sentence", "lower", "upper"];

function prepare(value: Amount, options: AmountInWordsOptions, withWords: boolean): Prepared {
  const code = option(options.currency, CURRENCIES, "RUB", "currency");
  const currency = code.toLowerCase() as Lowercase<Currency>;
  const minors = withWords
    ? (["digits", "omit-zero", "words"] as const)
    : (["digits", "omit-zero"] as const);
  const minor = option<"digits" | "omit-zero" | "words">(options.minor, minors, "digits", "minor");
  return {
    input: exactDecimal(value, currencyMinorDigits(currency)),
    engine: {
      lang: "ru",
      currency,
      ruCase: option(options.case, CASES, "nom", "case"),
      omitZeroMinor: minor === "omit-zero",
    },
    letterCase: option(options.letterCase, LETTER_CASES, "sentence", "letterCase"),
  };
}

function spell(input: string, options: Partial<EngineOptions>): NumberToWordsResult {
  const result = numberToWords(input, { lang: "ru", ...options });
  if (!result.ok) throw new AmountError("format", `«${input}» не читается как число.`);
  return result;
}

/** «Одна тысяча двести тридцать четыре рубля 56 копеек» */
export function amountInWords(value: Amount, options: AmountInWordsOptions = {}): string {
  const p = prepare(value, options, true);
  const result = spell(p.input, p.engine);
  const text = options.minor === "words" ? result.currencyWords : result.cheque;
  return applyTextCase(text, p.letterCase);
}

/** «1 234 (Одна тысяча двести тридцать четыре) рубля 56 копеек» */
export function contractAmount(value: Amount, options: AmountOptions = {}): string {
  const p = prepare(value, options, false);
  const { contract } = spell(p.input, p.engine);
  return contract ? contractLine(contract, p.letterCase) : "";
}

/** The amount in words with its VAT, counted in whole kopecks: net + vat = gross. */
export function amountWithVat(value: Amount, options: VatOptions): VatAmount {
  const p = prepare(value, options, false);
  const mode = option(options.mode, ["included", "added"] as const, "included", "mode");
  if (!Number.isInteger(options.rate) || options.rate < 1 || options.rate > 99) {
    throw new AmountError("option", "Параметр rate: нужен целый процент от 1 до 99.");
  }
  const result = vatInWords(p.input, { ...p.engine, mode, rate: options.rate });
  if (!result.ok) throw new AmountError("too-big", "Сумма с налогом слишком велика.");
  return {
    net: result.net,
    vat: result.tax,
    gross: result.gross,
    text: applyTextCase(result.line, p.letterCase),
  };
}

/** «двадцать один», «одна целая пять десятых» */
export function numberInWords(value: Amount, options: NumberOptions = {}): string {
  const input = exactDecimal(value, MAX_DECIMALS);
  const ruCase = option(options.case, CASES, "nom", "case");
  const letterCase = option(options.letterCase, LETTER_CASES, "lower", "letterCase");
  return applyTextCase(spell(input, { ruCase }).words, letterCase);
}

/**
 * Reads an amount in words, in any case, back into a decimal string: «одна тысяча рублей
 * 50 копеек» → "1000.50". A leading «1 000 (» and a trailing «в том числе НДС …» are skipped.
 */
export function parseAmountInWords(text: string, options: { currency?: Currency } = {}): string {
  const code = option(options.currency, CURRENCIES, "RUB", "currency");
  const minorDigits = currencyMinorDigits(code.toLowerCase() as Lowercase<Currency>);
  const result = ruWordsToNumber(text, { minorDigits });
  if (!result.ok) throw new AmountError("words", result.error || "Здесь нет числительных.");
  return result.value;
}
