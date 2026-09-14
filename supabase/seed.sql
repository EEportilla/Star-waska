-- ==============================================================================
-- STARWASKA - DATOS SEMILLA (CATEGORÍAS Y PRODUCTOS INICIALES)
-- ==============================================================================

-- 1. Categorías Iniciales
INSERT INTO public.categories (id, name, slug, icon, display_order)
VALUES 
    ('11111111-1111-1111-1111-111111111101', 'Cervezas', 'cervezas', 'Beer', 1),
    ('11111111-1111-1111-1111-111111111102', 'Licores & Destilados', 'licores', 'Wine', 2),
    ('11111111-1111-1111-1111-111111111103', 'Cócteles Listos', 'cocteles', 'GlassWater', 3),
    ('11111111-1111-1111-1111-111111111104', 'Refrescos & Bebidas', 'refrescos', 'Coffee', 4),
    ('11111111-1111-1111-1111-111111111105', 'Botanas & Snacks', 'botanas', 'Cookie', 5)
ON CONFLICT (slug) DO NOTHING;

-- 2. Productos Iniciales para Mostrador POS y Delivery
INSERT INTO public.products (category_id, name, barcode, description, price, cost_price, current_stock, min_stock_alert, image_url)
VALUES 
    -- Cervezas
    ('11111111-1111-1111-1111-111111111101', 'Cerveza Pilsen Callao 630ml', '7750243000101', 'Botella de cerveza rubia nacional', 8.50, 6.00, 48, 12, 'https://images.unsplash.com/photo-1608270192770-02a5c531d05a?w=400'),
    ('11111111-1111-1111-1111-111111111101', 'Cerveza Cusqueña Dorada 620ml', '7750243000102', 'Cerveza premium 100% cebada malteada', 9.50, 7.00, 36, 10, 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=400'),
    ('11111111-1111-1111-1111-111111111101', 'Cerveza Corona Extra 355ml Six Pack', '7750243000103', 'Pack de 6 botellas de cerveza Corona', 38.00, 29.00, 20, 5, 'https://images.unsplash.com/photo-1584225064785-c62a8b43d148?w=400'),
    ('11111111-1111-1111-1111-111111111101', 'Cerveza Stella Artois 330ml Six Pack', '7750243000104', 'Pack de 6 botellas premium importadas', 42.00, 32.00, 15, 5, 'https://images.unsplash.com/photo-1567696911980-2eed69a46042?w=400'),

    -- Licores
    ('11111111-1111-1111-1111-111111111102', 'Pisco Quebranta Tabernero 750ml', '7750243000201', 'Pisco puro nacional para chilcanos y pisco sour', 39.90, 29.00, 24, 6, 'https://images.unsplash.com/photo-1527061011665-3652c757a4d4?w=400'),
    ('11111111-1111-1111-1111-111111111102', 'Whisky Johnnie Walker Black Label 750ml', '7750243000202', 'Whisky escocés añejado 12 años', 119.00, 92.00, 12, 3, 'https://images.unsplash.com/photo-1527281400683-1aae777175f8?w=400'),
    ('11111111-1111-1111-1111-111111111102', 'Ron Cartavio Black 750ml', '7750243000203', 'Ron oscuro tradicional 2 años', 28.50, 20.00, 30, 8, 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=400'),
    ('11111111-1111-1111-1111-111111111102', 'Gin Tanqueray London Dry 750ml', '7750243000204', 'Gin clásico para gin tonic', 89.00, 68.00, 10, 3, 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=400'),

    -- Cócteles
    ('11111111-1111-1111-1111-111111111103', 'Chilcano de Pisco Listo 275ml', '7750243000301', 'Bebida lista para tomar con pisco y ginger ale', 12.00, 8.50, 40, 10, 'https://images.unsplash.com/photo-1556881286-fc6915169721?w=400'),
    ('11111111-1111-1111-1111-111111111103', 'Mojito Clásico Listo 330ml', '7750243000302', 'Mojito con ron, hierbabuena y limón', 14.00, 9.50, 25, 8, 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400'),

    -- Refrescos y Mezcladores
    ('11111111-1111-1111-1111-111111111104', 'Coca Cola Regular 1.5L', '7750243000401', 'Gaseosa sabor original en botella no retornable', 7.50, 5.20, 50, 15, 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400'),
    ('11111111-1111-1111-1111-111111111104', 'Evervess Ginger Ale 1.5L', '7750243000402', 'Mezclador ideal para cócteles y chilcanos', 6.50, 4.50, 35, 10, 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=400'),
    ('11111111-1111-1111-1111-111111111104', 'Agua San Mateo sin gas 600ml', '7750243000403', 'Agua mineral de manantial', 2.50, 1.40, 60, 20, 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=400'),

    -- Botanas & Snacks
    ('11111111-1111-1111-1111-111111111105', 'Papas Lays Clásicas Familiar 160g', '7750243000501', 'Papas fritas con sal de maras', 8.50, 6.00, 30, 8, 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=400'),
    ('11111111-1111-1111-1111-111111111105', 'Doritos Mega Queso 180g', '7750243000502', 'Tortillas de maíz con sabor a queso intenso', 9.00, 6.50, 28, 8, 'https://images.unsplash.com/photo-1621447504864-d8686e12698c?w=400'),
    ('11111111-1111-1111-1111-111111111105', 'Maní Salado Karinto 100g', '7750243000503', 'Maní tostado y salado para acompañar', 4.00, 2.50, 40, 10, 'https://images.unsplash.com/photo-1569466896818-335b1bedfcce?w=400')
ON CONFLICT (barcode) DO NOTHING;
