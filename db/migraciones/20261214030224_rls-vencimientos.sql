-- Aislamiento de los vencimientos (Para pagar, 0028): cada uno es de una sede, como los gastos. La
-- política es por centro y por sedes visibles. Los permisos son los de gastos (ver y cargar).

-- Claves hacia el centro y la sede. Van acá y no en el esquema de Drizzle: gastos no importa
-- archivos internos de otro módulo.
alter table vencimientos add constraint vencimientos_centro_fk foreign key (centro_id) references centros (id);
alter table vencimientos add constraint vencimientos_sede_fk foreign key (sede_id) references sedes (id);

alter table vencimientos enable row level security;
alter table vencimientos force row level security;
create policy aislamiento on vencimientos
  using (centro_id = (select app_centro_actual())
         and sede_id = any ((select app_sedes_visibles())::uuid[]))
  with check (centro_id = (select app_centro_actual())
              and sede_id = any ((select app_sedes_visibles())::uuid[]));
