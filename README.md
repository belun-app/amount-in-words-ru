# amount-in-words-ru

[![CI](https://github.com/belun-app/amount-in-words-ru/actions/workflows/ci.yml/badge.svg)](https://github.com/belun-app/amount-in-words-ru/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/amount-in-words-ru)](https://www.npmjs.com/package/amount-in-words-ru)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Сумма прописью для счетов, договоров и платёжек: рубли и ещё 24 валюты, копейки цифрами или
словами, шесть падежей, строка «в том числе НДС» и обратное чтение слов в цифры. Значение, которое
нельзя записать точно, пакет не округляет, а отклоняет с кодом ошибки.

**Живое демо:** [belun.app/ru/convert/number-to-words-converter](https://belun.app/ru/convert/number-to-words-converter/)
(тот же движок).

> Money amounts and numbers in Russian words: 25 currencies, all six grammatical cases, kopecks,
> the VAT line, and parsing words back to digits. Works in browsers and Node 20+, zero
> dependencies, 10 kB gzipped. Function names and types are in English, output and error messages
> in Russian.

## Установка

```sh
npm install amount-in-words-ru
```

```js
import {
  amountInWords,
  amountWithVat,
  contractAmount,
  numberInWords,
  parseAmountInWords,
} from "amount-in-words-ru";

amountInWords(1234.56);
// "Одна тысяча двести тридцать четыре рубля 56 копеек"
amountInWords("1 000 000,01", { minor: "words" });
// "Один миллион рублей одна копейка"
amountInWords(5, { currency: "BYN", minor: "omit-zero" });
// "Пять белорусских рублей"
amountInWords(21.5, { case: "gen", letterCase: "lower" });
// "двадцати одного рубля 50 копеек"
amountInWords(21n, { currency: "JPY", letterCase: "upper" });
// "ДВАДЦАТЬ ОДНА ИЕНА"
contractAmount(1234.56);
// "1 234 (Одна тысяча двести тридцать четыре) рубля 56 копеек"
amountWithVat("1234.56", { rate: 22 }).text;
// "Одна тысяча двести тридцать четыре рубля 56 копеек, в том числе НДС 22% — двести двадцать два рубля 63 копейки"
amountWithVat(100, { rate: 20, mode: "added" }).gross;
// "120.00"
numberInWords("1,5");
// "одна целая пять десятых"
numberInWords(232, { case: "dat" });
// "двумстам тридцати двум"
parseAmountInWords("одна тысяча двести рублей 50 копеек");
// "1200.50"
```

Без сборщика: `import { amountInWords } from "https://cdn.jsdelivr.net/npm/amount-in-words-ru/dist/index.js"`
в `<script type="module">`. Готовая страница: [examples/browser.html](examples/browser.html).

## API

| Функция | Результат |
| --- | --- |
| `amountInWords(value, options?)` | Сумма прописью |
| `contractAmount(value, options?)` | Форма для договора: цифры, в скобках слова, единица |
| `amountWithVat(value, { rate, mode?, ...options })` | `{ net, vat, gross, text }`; суммы — десятичные строки, `net + vat = gross` до копейки |
| `numberInWords(value, options?)` | Число без валюты, целое или десятичное (до 20 знаков после запятой) |
| `parseAmountInWords(text, { currency? })` | Слова в любом падеже → десятичная строка |
| `CURRENCIES` | Коды валют |

`value` — `number`, `bigint` или строка. В строке допустимы точка или запятая, пробелы между
группами по три цифры и минус.

| Параметр | Значения | По умолчанию |
| --- | --- | --- |
| `currency` | код из `CURRENCIES` | `"RUB"` |
| `case` | `"nom"`, `"gen"`, `"dat"`, `"acc"`, `"ins"`, `"prep"` | `"nom"` |
| `letterCase` | `"sentence"` (с заглавной буквы), `"lower"`, `"upper"` | `"sentence"`, в `numberInWords` — `"lower"` |
| `minor` | `"digits"` («00 копеек»), `"omit-zero"` (без «00 копеек»), `"words"` (копейки словами, только в `amountInWords`) | `"digits"` |
| `rate` | ставка НДС, целое от 1 до 99 | обязателен |
| `mode` | `"included"` (налог внутри суммы), `"added"` (сверху) | `"included"` |

Валюты: RUB, BYN, KZT, UAH, KGS, UZS, USD, EUR, GBP, CHF, CNY, JPY, INR, PKR, BDT, AED, SAR, QAR,
KWD, BHD, OMR, ZAR, NGN, KES, PHP. У JPY нет дробной части, у KWD, BHD и OMR три знака, у
остальных два.

### Ошибки

Неподходящее значение бросает `AmountError` с полем `code` и сообщением на русском.

| `code` | Когда |
| --- | --- |
| `format` | Не число или запись, которую можно прочесть по-разному (`"1,234.56"`, `"5 руб."`) |
| `unsafe` | `number`, который уже мог потерять цифры: `0.1 + 0.2`, целое больше `Number.MAX_SAFE_INTEGER`, дробное длиннее 15 значащих цифр. Передайте строку или `bigint` |
| `precision` | Знаков после запятой больше, чем у валюты: `"1.005"` рубля. Округляет вызывающий код |
| `too-big` | Больше 21 цифры в целой части: за квинтиллионами названий нет |
| `option` | Неизвестное значение параметра |
| `words` | Текст не читается как сумма |

## Ограничения

- Размер: 27 кБ после минификации, 10 кБ gzip. Английские таблицы движка входят в эти цифры,
  потому что у сайта и пакета общий код.
- Скорость: около 18 600 вызовов `amountInWords` в секунду для сумм до 1,6 млрд (Node 22, Intel
  Core i7-8750H, машина занята другими задачами).
- Злотого (PLN) и других валют вне списка нет.
- Доллар — «доллар», без «США»: добавьте уточнение сами, если его требует документ.
- `numberInWords` даёт мужской род («двадцать один», «два»); счёт предметов женского рода не
  поддержан.
- Строка НДС пишет ставку цифрами, а налог ставит в именительный падеж, в каком бы падеже ни
  стояла сама сумма.
- Порядковые числительные и английский язык в API не входят; они есть в
  [@belun-app/tool-engines](https://www.npmjs.com/package/@belun-app/tool-engines).

## Похожие пакеты

Проверено на версиях в скобках.

- [`rubles`](https://www.npmjs.com/package/rubles) (3.0.0) — маленький и проверенный временем:
  рубли и копейки цифрами в именительном падеже.
- [`ru-kit-js`](https://www.npmjs.com/package/ru-kit-js) (1.0.0) — сумма прописью вместе с
  проверкой ИНН, ОГРН, СНИЛС, телефонами и транслитерацией; третий знак после запятой округляет.
- [`number-to-cyrillic`](https://www.npmjs.com/package/number-to-cyrillic) (2.7.0) — русский,
  украинский и английский, четыре валюты, части результата отдельными полями.
- [`to-words`](https://www.npmjs.com/package/to-words) (7.5.1) — 137 локалей, русская среди них.

Отличия этого пакета: косвенные падежи всей фразы, форма для договора, НДС, обратное чтение и
отказ вместо округления.

## Версии

До 1.0 минорная версия может менять API; см. [список изменений](CHANGELOG.md).

## Лицензия

[MIT](LICENSE) © 2026 Dmitriy Semenkevich.
