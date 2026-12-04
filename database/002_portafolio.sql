BEGIN;
DO $$ BEGIN IF current_database() <> 'orbita' THEN RAISE EXCEPTION 'Base incorrecta'; END IF; END $$;
ALTER TABLE orbita.proyectos ADD COLUMN descripcion text NOT NULL DEFAULT '', ADD COLUMN responsable text NOT NULL DEFAULT '', ADD COLUMN estado text NOT NULL DEFAULT 'planificacion' CHECK (estado IN ('planificacion','en_curso','en_riesgo','finalizado'));
COMMIT;
