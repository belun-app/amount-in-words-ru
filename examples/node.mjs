// npm run build && node examples/node.mjs 1234.56 [RUB] [nom|gen|dat|acc|ins|prep]
import {
  AmountError,
  amountInWords,
  amountWithVat,
  contractAmount,
  numberInWords,
} from "amount-in-words-ru";

const [value = "1234.56", currency = "RUB", grammaticalCase = "nom"] = process.argv.slice(2);
try {
  const options = { currency, case: grammaticalCase };
  console.log(amountInWords(value, options));
  console.log(amountInWords(value, { ...options, minor: "words" }));
  console.log(contractAmount(value, options));
  console.log(amountWithVat(value, { ...options, rate: 22 }).text);
  console.log(numberInWords(value, { case: grammaticalCase }));
} catch (error) {
  if (!(error instanceof AmountError)) throw error;
  console.error(`${error.message} (${error.code})`);
  process.exitCode = 1;
}
