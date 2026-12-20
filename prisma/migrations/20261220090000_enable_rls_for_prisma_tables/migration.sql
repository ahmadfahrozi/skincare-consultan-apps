-- Prisma connects to PostgreSQL from the trusted application server.
-- Keep browser/API roles from accessing these tables directly through the Data API.
ALTER TABLE "brands" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ingredients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "benefits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "product_ingredients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ingredient_benefits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ingredient_benefit_evidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "chat_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "chat_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "skin_analyses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "skin_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "skin_progress_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "skin_progress_findings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "skin_progress_products" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "skin_progress_photos" ENABLE ROW LEVEL SECURITY;
