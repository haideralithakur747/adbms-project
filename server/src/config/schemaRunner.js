export function parseSqlScript(script) {
  let delimiter = ';';
  let pending = '';
  const statements = [];

  for (const line of script.split(/\r?\n/)) {
    const delimiterDirective = line.match(/^\s*DELIMITER\s+(\S+)\s*$/i);
    if (delimiterDirective) {
      if (pending.trim()) {
        throw new Error('A DELIMITER directive was encountered before the previous SQL statement ended.');
      }
      delimiter = delimiterDirective[1];
      continue;
    }

    pending += `${line}\n`;
    let delimiterIndex = pending.indexOf(delimiter);
    while (delimiterIndex !== -1) {
      const statement = pending.slice(0, delimiterIndex).trim();
      if (statement) statements.push(statement);
      pending = pending.slice(delimiterIndex + delimiter.length);
      delimiterIndex = pending.indexOf(delimiter);
    }
  }

  if (pending.trim()) statements.push(pending.trim());
  return statements;
}
