export const MAX_SCHOOL_LEVEL_LENGTH = 50;

export function parseSchoolLevel(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value !== 'string' ||
    value.trim().length > MAX_SCHOOL_LEVEL_LENGTH
  ) {
    throw new Error(
      `School level must be text of ${MAX_SCHOOL_LEVEL_LENGTH} characters or fewer.`,
    );
  }
  return value.trim() || null;
}
