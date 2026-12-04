BEGIN;
CREATE TABLE IF NOT EXISTS orbita.areas_proyecto (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proyecto_id bigint NOT NULL REFERENCES orbita.proyectos(id) ON DELETE RESTRICT,
  nombre text NOT NULL CHECK (length(trim(nombre)) BETWEEN 1 AND 80 AND lower(trim(nombre)) <> 'sin área'),
  color text NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  UNIQUE (proyecto_id, nombre)
);
CREATE UNIQUE INDEX IF NOT EXISTS areas_proyecto_nombre_ci ON orbita.areas_proyecto(proyecto_id, lower(nombre));
INSERT INTO orbita.areas_proyecto(proyecto_id,nombre,color)
SELECT DISTINCT proyecto_id, area, CASE area WHEN 'Calidad' THEN '#65a995' WHEN 'Digital' THEN '#9c83c7' WHEN 'Marketing' THEN '#d7ad6d' ELSE '#7589b5' END
FROM orbita.cronograma_elementos WHERE trim(area) <> '' AND lower(trim(area)) <> 'sin área'
ON CONFLICT DO NOTHING;
COMMIT;
