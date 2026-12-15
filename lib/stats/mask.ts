// People sometimes type how to reach them into the chat. The owner's chat page hides that by default:
// reading what someone asked about robots does not need their email address or phone number.

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
// A run that starts with + or 0 (or with a bracket before them) and holds digits with the separators people use in numbers.
const PHONE = /(?<![\p{L}\p{N}.,])\(?(?:\+|0)[\d\s\-/().]{5,}\d/gu;
// A date or a range of dates has the same shape, so a run holding one is left as it is.
const DATE = /(?<!\d)\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2})(?!\d)/;

export function maskContact(text: string): string {
  return text.replace(EMAIL, '[email]').replace(PHONE, (match) => {
    const digits = match.replace(/\D/g, '').length;
    return digits >= 7 && !DATE.test(match) ? '[phone]' : match;
  });
}
