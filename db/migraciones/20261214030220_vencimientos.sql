CREATE TABLE "vencimientos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"centro_id" uuid NOT NULL,
	"sede_id" uuid NOT NULL,
	"concepto" text NOT NULL,
	"monto" bigint NOT NULL,
	"vence_el" date NOT NULL,
	"categoria" text NOT NULL,
	"registrado_por_tipo" text NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"registrado_en" timestamp with time zone NOT NULL,
	"pagado_en" timestamp with time zone,
	"gasto_id" uuid,
	CONSTRAINT "vencimientos_monto" CHECK ("vencimientos"."monto" > 0),
	CONSTRAINT "vencimientos_registrado_por" CHECK ("vencimientos"."registrado_por_tipo" in ('usuario', 'soporte')),
	CONSTRAINT "vencimientos_pago" CHECK (("vencimientos"."pagado_en" is null) = ("vencimientos"."gasto_id" is null))
);
--> statement-breakpoint
ALTER TABLE "vencimientos" ADD CONSTRAINT "vencimientos_gasto_id_gastos_id_fk" FOREIGN KEY ("gasto_id") REFERENCES "public"."gastos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vencimientos_centro_sede_vence" ON "vencimientos" USING btree ("centro_id","sede_id","vence_el");