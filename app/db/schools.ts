import { getDb } from './connection';
import { schools } from './schemas';
import { eq, sql } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

export const getSchoolById = async (id: string) => {
  const db = getDb();
  const results = await db
    .select()
    .from(schools)
    .where(eq(schools.id, id))
    .limit(1);
  return results[0] || null;
};

export const getSchoolBySlug = async (slug: string) => {
  const db = getDb();
  const results = await db
    .select()
    .from(schools)
    .where(eq(schools.slug, slug))
    .limit(1);
  return results[0] || null;
};

export const createSchool = async (name: string, userId: string) => {
  const db = getDb();
  name = name.trim();
  // Reuse a known school even if the spelling differs only in case.
  const match = () =>
    db
      .select()
      .from(schools)
      .where(sql`trim(${schools.name}) COLLATE NOCASE = ${name}`)
      .orderBy(sql`(${schools.name} = ${name}) DESC`, schools.id)
      .limit(1);
  const [existing] = await match();
  if (existing) {
    return existing;
  }
  const id = uuidv4();
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  // Check if slug already exists, if so append a short hash or number
  let finalSlug = slug;
  let counter = 1;
  while (await getSchoolBySlug(finalSlug)) {
    finalSlug = `${slug}-${counter}`;
    counter += 1;
  }

  // The WHERE NOT EXISTS check is inside the insert so simultaneous
  // manual/JSON creation cannot create equivalent school-name variants.
  await db.insert(schools).select(sql`
    SELECT ${id}, ${name}, ${finalSlug}, ${userId}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    WHERE NOT EXISTS (SELECT 1 FROM ${schools} WHERE trim(${schools.name}) COLLATE NOCASE = ${name})
  `);
  const [school] = await match();
  return school;
};
