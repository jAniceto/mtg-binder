// Short random ids such as "c_1a2b3c4d5e6f". Prefix tells what the id is for.
export function newId(prefix) {
  return `${prefix}_${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`
}
