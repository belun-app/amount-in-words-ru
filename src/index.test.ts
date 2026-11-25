import { describe, expect, it } from "vitest";
import {
  AmountError,
  CURRENCIES,
  type Currency,
  type GrammaticalCase,
  amountInWords,
  amountWithVat,
  contractAmount,
  numberInWords,
  parseAmountInWords,
} from "./index.js";

function code(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof AmountError) return error.code;
    throw error;
  }
  return "";
}

describe("amountInWords", () => {
  it.each([
    [0, "Ноль рублей 00 копеек"],
    [1, "Один рубль 00 копеек"],
    [0.01, "Ноль рублей 01 копейка"],
    [1002.02, "Одна тысяча два рубля 02 копейки"],
    [1234.56, "Одна тысяча двести тридцать четыре рубля 56 копеек"],
    [2_001_001, "Два миллиона одна тысяча один рубль 00 копеек"],
    [-5, "Минус пять рублей 00 копеек"],
    ["1 000 000,01", "Один миллион рублей 01 копейка"],
    ["1 000 000", "Один миллион рублей 00 копеек"],
    ["−12.3", "Минус двенадцать рублей 30 копеек"],
    [
      12345678901234567890n,
      "Двенадцать квинтиллионов триста сорок пять квадриллионов шестьсот семьдесят восемь триллионов девятьсот один миллиард двести тридцать четыре миллиона пятьсот шестьдесят семь тысяч восемьсот девяносто рублей 00 копеек",
    ],
  ])("%s", (value, words) => {
    expect(amountInWords(value)).toBe(words);
  });

  it("writes kopecks in digits, in words, or not at all when there are none", () => {
    expect(amountInWords(5.5, { minor: "digits" })).toBe("Пять рублей 50 копеек");
    expect(amountInWords(5, { minor: "omit-zero" })).toBe("Пять рублей");
    expect(amountInWords(5.01, { minor: "omit-zero" })).toBe("Пять рублей 01 копейка");
    expect(amountInWords(5.21, { minor: "words" })).toBe("Пять рублей двадцать одна копейка");
    expect(amountInWords(5, { minor: "words" })).toBe("Пять рублей");
  });

  it("declines the whole phrase", () => {
    const of = (c: GrammaticalCase) =>
      amountInWords(1021.02, { case: c, letterCase: "lower", minor: "words" });
    expect(of("gen")).toBe("одной тысячи двадцати одного рубля двух копеек");
    expect(of("dat")).toBe("одной тысяче двадцати одному рублю двум копейкам");
    expect(of("acc")).toBe("одну тысячу двадцать один рубль две копейки");
    expect(of("ins")).toBe("одной тысячей двадцатью одним рублём двумя копейками");
    expect(of("prep")).toBe("одной тысяче двадцати одном рубле двух копейках");
  });

  it("knows the gender, the forms and the precision of other currencies", () => {
    expect(amountInWords(2.02, { currency: "BYN" })).toBe("Два белорусских рубля 02 копейки");
    expect(amountInWords(1.01, { currency: "UAH" })).toBe("Одна гривна 01 копейка");
    expect(amountInWords(5, { currency: "KZT", minor: "omit-zero" })).toBe("Пять тенге");
    expect(amountInWords(2.22, { currency: "USD" })).toBe("Два доллара 22 цента");
    expect(amountInWords("1,250", { currency: "KWD" })).toBe("Один динар 250 филсов");
    expect(amountInWords(21, { currency: "JPY" })).toBe("Двадцать одна иена");
  });

  it("spells every listed currency", () => {
    for (const currency of CURRENCIES) {
      const words = amountInWords(21, { currency, letterCase: "lower" });
      expect(words).toMatch(/^двадцать од(?:ин|на) [а-я]/);
      expect(parseAmountInWords(words, { currency })).toMatch(/^21(?:\.0+)?$/);
    }
  });

  it("changes the letter case", () => {
    expect(amountInWords(1, { letterCase: "lower" })).toBe("один рубль 00 копеек");
    expect(amountInWords(1, { letterCase: "upper" })).toBe("ОДИН РУБЛЬ 00 КОПЕЕК");
  });
});

describe("values that cannot be written exactly are refused", () => {
  it.each([
    ["format", "", Number.NaN, Number.POSITIVE_INFINITY, "abc", "1,234.56", "1.234.567", "12 34"],
    ["format", "1e5", "0x10", "5 руб.", "+5", ".5", "5.", "--5", null, undefined, {}, true],
    ["unsafe", 0.1 + 0.2, 2 ** 53, 1e21, 1e-7, 12345678901234 + 0.5678],
    ["precision", 1.005, "1.005", "1.500", "0.001"],
    ["too-big", "1000000000000000000000", 10n ** 21n],
  ])("%s", (expected, ...values) => {
    for (const value of values) {
      expect(`${value}: ${code(() => amountInWords(value as number))}`).toBe(
        `${value}: ${expected}`,
      );
    }
  });

  it("takes the largest values that are exact", () => {
    expect(amountInWords(Number.MAX_SAFE_INTEGER)).toContain("девяносто один рубль");
    expect(amountInWords("999999999999999999999.99")).toContain("квинтиллионов");
    expect(amountInWords(1234567890123.45)).toContain("рубля 45 копеек");
  });

  it("counts decimals by currency", () => {
    expect(code(() => amountInWords("1.5", { currency: "JPY" }))).toBe("precision");
    expect(code(() => amountInWords("1.505"))).toBe("precision");
    expect(code(() => amountInWords("1.505", { currency: "BHD" }))).toBe("");
  });

  it("refuses options it does not know", () => {
    expect(code(() => amountInWords(1, { currency: "PLN" as Currency }))).toBe("option");
    expect(code(() => amountInWords(1, { currency: "rub" as Currency }))).toBe("option");
    expect(code(() => amountInWords(1, { case: "voc" as GrammaticalCase }))).toBe("option");
    expect(code(() => contractAmount(1, { minor: "words" as "digits" }))).toBe("option");
    expect(code(() => amountWithVat(1, { rate: 0 }))).toBe("option");
    expect(code(() => amountWithVat(1, { rate: 12.5 }))).toBe("option");
  });
});

describe("contractAmount", () => {
  it("puts the words between the figure and the unit", () => {
    expect(contractAmount(1234.56)).toBe(
      "1 234 (Одна тысяча двести тридцать четыре) рубля 56 копеек",
    );
    expect(contractAmount("1000000", { minor: "omit-zero", letterCase: "lower" })).toBe(
      "1 000 000 (один миллион) рублей",
    );
  });
});

describe("amountWithVat", () => {
  it("takes the tax out of the amount, or adds it", () => {
    expect(amountWithVat("1234.56", { rate: 22 })).toEqual({
      net: "1011.93",
      vat: "222.63",
      gross: "1234.56",
      text: "Одна тысяча двести тридцать четыре рубля 56 копеек, в том числе НДС 22% — двести двадцать два рубля 63 копейки",
    });
    const added = amountWithVat(100, { rate: 20, mode: "added" });
    expect(added).toMatchObject({ net: "100.00", vat: "20.00", gross: "120.00" });
  });

  it("keeps net + vat = gross for every amount", () => {
    const kopecks = (s: string) => BigInt(s.replace(".", ""));
    for (let n = 1; n < 3000; n += 7) {
      for (const rate of [5, 7, 10, 20, 22]) {
        const r = amountWithVat(n / 100, { rate });
        expect(kopecks(r.net) + kopecks(r.vat)).toBe(kopecks(r.gross));
      }
    }
  });

  it("refuses a total there are no names for", () => {
    const top = "999999999999999999999.99";
    expect(code(() => amountWithVat(top, { rate: 20, mode: "added" }))).toBe("too-big");
  });
});

describe("numberInWords", () => {
  it("reads whole numbers and decimals", () => {
    expect(numberInWords(21)).toBe("двадцать один");
    expect(numberInWords("1,5")).toBe("одна целая пять десятых");
    expect(numberInWords(1.5, { case: "gen", letterCase: "sentence" })).toBe(
      "Одной целой пяти десятых",
    );
    expect(code(() => numberInWords(`0.${"1".repeat(21)}`))).toBe("precision");
  });
});

describe("parseAmountInWords", () => {
  it("reads any case, the contract form and the VAT line", () => {
    expect(parseAmountInWords("одна тысяча рублей 50 копеек")).toBe("1000.50");
    expect(parseAmountInWords("двумстам тридцати двум рублям")).toBe("232");
    expect(parseAmountInWords(contractAmount(1234.56))).toBe("1234.56");
    expect(parseAmountInWords(amountWithVat(1234.56, { rate: 22 }).text)).toBe("1234.56");
    expect(code(() => parseAmountInWords(""))).toBe("words");
    expect(code(() => parseAmountInWords("пять двадцать рублей"))).toBe("words");
  });

  it("gives back what amountInWords wrote, in every case and with kopecks in words", () => {
    const cases = ["nom", "gen", "dat", "acc", "ins", "prep"] as const;
    for (let n = 1; n < 1e14; n = n * 3 + 7) {
      const value = `${Math.floor(n / 100)}.${String(n % 100).padStart(2, "0")}`;
      for (const c of cases) {
        const words = amountInWords(value, { case: c, minor: "words" });
        expect(`${words}: ${Number(parseAmountInWords(words))}`).toBe(`${words}: ${Number(value)}`);
        expect(parseAmountInWords(amountInWords(value, { case: c }))).toBe(value);
      }
    }
  });
});
