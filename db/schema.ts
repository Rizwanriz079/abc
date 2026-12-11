import {sqliteTable, integer, text} from 'drizzle-orm/sqlite-core';
export const workspace = sqliteTable('workspace', {id: integer('id').primaryKey(), version: integer('version').notNull(), data: text('data').notNull()});
export const staffSession=sqliteTable('staff_session',{token:text('token').primaryKey(),company:integer('company').notNull(),person:text('person').notNull(),revision:text('revision').notNull(),expires:integer('expires').notNull()});
export const loginLimit=sqliteTable('login_limit',{bucket:text('bucket').primaryKey(),count:integer('count').notNull()});
export const employeeSequence=sqliteTable('employee_sequence',{day:text('day').primaryKey(),lastNumber:integer('last_number').notNull()});
