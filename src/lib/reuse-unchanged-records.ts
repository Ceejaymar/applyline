type RecordWithId = { id: string };

function isEqualValue(a: unknown, b: unknown) {
  if (Object.is(a, b)) {
    return true;
  }

  return (
    Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]))
  );
}

function isEqualRecord<T extends object>(a: T, b: T) {
  const aKeys = Object.keys(a) as Array<keyof T>;

  return (
    aKeys.length === Object.keys(b).length &&
    aKeys.every((key) => key in b && isEqualValue(a[key], b[key]))
  );
}

/**
 * Returns `next`, but with the previous object for each record whose fields are
 * the same. Returns `previous` itself when nothing changed at all.
 */
export function reuseUnchangedRecords<T extends RecordWithId>(previous: T[], next: T[]): T[] {
  const previousById = new Map(previous.map((record) => [record.id, record]));
  const records = next.map((record) => {
    const previousRecord = previousById.get(record.id);
    return previousRecord && isEqualRecord(previousRecord, record) ? previousRecord : record;
  });

  return records.length === previous.length &&
    records.every((record, index) => record === previous[index])
    ? previous
    : records;
}
