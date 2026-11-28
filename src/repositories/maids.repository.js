const escapeLike = (value) => value.replace(/[\\%_]/g, '\\$&');

const toPublicProfile = (row) => ({
  id: row.id,
  firstName: row.first_name,
  nationality: row.nationality,
  yearsExperience: row.years_experience,
  stayType: row.stay_type,
  monthlySalaryEgp: row.monthly_salary_egp,
  area: row.area,
  languages: row.languages,
  rating: row.rating === null ? null : Number(row.rating),
});

export function createMaidsRepository(prisma) {
  return {
    /**
     * Raw SQL because the ranking (area match, shared languages, rating) has no Prisma query-builder equivalent.
     * $queryRaw as a tagged template sends every ${} as a bound parameter, so this is not open to SQL injection.
     */
    async searchPublicProfiles({ service, stayType, area, languages = [], maxSalaryEgp = null, nationality = null, limit = 10 }) {
      const areaPattern = `%${escapeLike(area)}%`;
      const rows = await prisma.$queryRaw`
        SELECT m.id, m.first_name, m.nationality, m.years_experience, m.stay_type::text AS stay_type,
               m.monthly_salary_egp, m.area, m.languages, m.rating
        FROM maids m
        JOIN maid_services ms ON ms.maid_id = m.id AND ms.service_code = ${service}
        WHERE m.is_available
          AND m.stay_type::text IN (${stayType}, 'both')
          AND (${maxSalaryEgp}::int IS NULL OR m.monthly_salary_egp <= ${maxSalaryEgp}::int)
          AND (${nationality}::text IS NULL OR m.nationality = ${nationality}::text)
        ORDER BY (m.area ILIKE ${areaPattern}) DESC,
                 cardinality(ARRAY(SELECT unnest(m.languages) INTERSECT SELECT unnest(${languages}::text[]))) DESC,
                 m.rating DESC NULLS LAST,
                 m.years_experience DESC
        LIMIT ${limit}::int`;
      return rows.map(toPublicProfile);
    },

    async findAvailableIds(ids) {
      const rows = await prisma.maid.findMany({
        where: { id: { in: ids }, isAvailable: true },
        select: { id: true },
      });
      return new Set(rows.map((r) => r.id));
    },
  };
}
