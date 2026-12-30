import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Used only to compare migrations with the schema. The app opens its own database.
  datasource: { url: 'file:./local-data/prisma-tool.db' },
});
