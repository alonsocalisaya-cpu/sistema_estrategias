-- Ejecutar conectado exclusivamente a la base orbita. No modifica fondoempleo.
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'orbita' THEN RAISE EXCEPTION 'Conéctate a la base orbita antes de ejecutar este script'; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS orbita;

CREATE TABLE orbita.proyectos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre text NOT NULL CHECK (length(trim(nombre)) BETWEEN 1 AND 200),
  fecha_inicio date NOT NULL,
  fecha_fin date NOT NULL CHECK (fecha_fin >= fecha_inicio),
  creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE orbita.cronograma_elementos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proyecto_id bigint NOT NULL REFERENCES orbita.proyectos(id) ON DELETE RESTRICT,
  superior_id bigint,
  tipo text NOT NULL CHECK (tipo IN ('activity','phase','milestone','decision','control')),
  nombre text NOT NULL CHECK (length(trim(nombre)) BETWEEN 1 AND 120),
  area text NOT NULL,
  responsable text NOT NULL DEFAULT '',
  inicio date NOT NULL,
  fin date NOT NULL CHECK (fin >= inicio),
  estado text NOT NULL CHECK (estado IN ('pending','progress','done')),
  prioridad smallint NOT NULL CHECK (prioridad BETWEEN 1 AND 3),
  es_entregable boolean NOT NULL DEFAULT false,
  orden integer NOT NULL DEFAULT 0,
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  UNIQUE (proyecto_id,id),
  FOREIGN KEY (proyecto_id,superior_id) REFERENCES orbita.cronograma_elementos(proyecto_id,id) ON DELETE RESTRICT,
  CHECK (superior_id IS DISTINCT FROM id),
  CHECK (tipo NOT IN ('milestone','decision','control') OR inicio = fin)
);

CREATE TABLE orbita.cronograma_dependencias (
  proyecto_id bigint NOT NULL,
  elemento_id bigint NOT NULL,
  predecesor_id bigint NOT NULL,
  condicion text NOT NULL DEFAULT '',
  PRIMARY KEY (proyecto_id,elemento_id,predecesor_id),
  FOREIGN KEY (proyecto_id,elemento_id) REFERENCES orbita.cronograma_elementos(proyecto_id,id) ON DELETE CASCADE,
  FOREIGN KEY (proyecto_id,predecesor_id) REFERENCES orbita.cronograma_elementos(proyecto_id,id) ON DELETE RESTRICT,
  CHECK (elemento_id <> predecesor_id)
);

CREATE TABLE orbita.flujogramas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proyecto_id bigint NOT NULL REFERENCES orbita.proyectos(id) ON DELETE RESTRICT,
  titulo text NOT NULL CHECK (length(trim(titulo)) BETWEEN 1 AND 200),
  version_modelo integer NOT NULL DEFAULT 1 CHECK (version_modelo > 0),
  -- Modelo completo versionado: conserva figuras, rutas, grupos y propiedades del editor.
  modelo jsonb NOT NULL CHECK (jsonb_typeof(modelo) = 'object' AND jsonb_typeof(modelo->'nodes') = 'array' AND jsonb_typeof(modelo->'edges') = 'array'),
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cronograma_superior_idx ON orbita.cronograma_elementos(proyecto_id,superior_id);
CREATE INDEX cronograma_predecesor_idx ON orbita.cronograma_dependencias(proyecto_id,predecesor_id);
CREATE INDEX flujogramas_proyecto_idx ON orbita.flujogramas(proyecto_id);
COMMIT;
