-- CreateEnum
CREATE TYPE "stay_type" AS ENUM ('stay_in', 'stay_out', 'both');

-- CreateEnum
CREATE TYPE "channel" AS ENUM ('app', 'whatsapp');

-- CreateEnum
CREATE TYPE "conversation_status" AS ENUM ('bot', 'handoff', 'closed');

-- CreateEnum
CREATE TYPE "message_role" AS ENUM ('user', 'model');

-- CreateEnum
CREATE TYPE "lead_status" AS ENUM ('open', 'contacted', 'converted', 'lost');

-- CreateEnum
CREATE TYPE "order_status" AS ENUM ('pending_confirmation', 'confirmed', 'cancelled');

-- CreateTable
CREATE TABLE "services" (
    "code" TEXT NOT NULL,
    "name_ar" TEXT NOT NULL,

    CONSTRAINT "services_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "maids" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "first_name" TEXT NOT NULL,
    "nationality" CHAR(2) NOT NULL,
    "years_experience" SMALLINT NOT NULL,
    "stay_type" "stay_type" NOT NULL,
    "monthly_salary_egp" INTEGER NOT NULL,
    "area" TEXT NOT NULL,
    "languages" TEXT[],
    "rating" DECIMAL(2,1),
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "maids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maid_private" (
    "maid_id" UUID NOT NULL,
    "phone" TEXT NOT NULL,
    "national_id" TEXT,
    "address" TEXT,

    CONSTRAINT "maid_private_pkey" PRIMARY KEY ("maid_id")
);

-- CreateTable
CREATE TABLE "maid_services" (
    "service_code" TEXT NOT NULL,
    "maid_id" UUID NOT NULL,

    CONSTRAINT "maid_services_pkey" PRIMARY KEY ("service_code","maid_id")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "phone" TEXT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "channel" "channel" NOT NULL DEFAULT 'app',
    "status" "conversation_status" NOT NULL DEFAULT 'bot',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" BIGSERIAL NOT NULL,
    "conversation_id" UUID NOT NULL,
    "role" "message_role" NOT NULL,
    "content" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "conversation_id" UUID,
    "service_code" TEXT NOT NULL,
    "stay_type" "stay_type" NOT NULL,
    "area" TEXT NOT NULL,
    "budget_egp" INTEGER,
    "notes" TEXT,
    "status" "lead_status" NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lead_id" UUID NOT NULL,
    "status" "order_status" NOT NULL DEFAULT 'pending_confirmation',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_choices" (
    "order_id" UUID NOT NULL,
    "preference" SMALLINT NOT NULL,
    "maid_id" UUID NOT NULL,

    CONSTRAINT "order_choices_pkey" PRIMARY KEY ("order_id","preference")
);

-- CreateTable
CREATE TABLE "handoffs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "handoffs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "maids_is_available_stay_type_monthly_salary_egp_idx" ON "maids"("is_available", "stay_type", "monthly_salary_egp");

-- CreateIndex
CREATE UNIQUE INDEX "clients_phone_key" ON "clients"("phone");

-- CreateIndex
CREATE INDEX "conversations_client_id_status_idx" ON "conversations"("client_id", "status");

-- CreateIndex
CREATE INDEX "messages_conversation_id_id_idx" ON "messages"("conversation_id", "id");

-- CreateIndex
CREATE INDEX "leads_status_created_at_idx" ON "leads"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "leads_conversation_id_created_at_idx" ON "leads"("conversation_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "orders_lead_id_idx" ON "orders"("lead_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_choices_order_id_maid_id_key" ON "order_choices"("order_id", "maid_id");

-- CreateIndex
CREATE INDEX "handoffs_resolved_at_created_at_idx" ON "handoffs"("resolved_at", "created_at");

-- AddForeignKey
ALTER TABLE "maid_private" ADD CONSTRAINT "maid_private_maid_id_fkey" FOREIGN KEY ("maid_id") REFERENCES "maids"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maid_services" ADD CONSTRAINT "maid_services_service_code_fkey" FOREIGN KEY ("service_code") REFERENCES "services"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maid_services" ADD CONSTRAINT "maid_services_maid_id_fkey" FOREIGN KEY ("maid_id") REFERENCES "maids"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_service_code_fkey" FOREIGN KEY ("service_code") REFERENCES "services"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_choices" ADD CONSTRAINT "order_choices_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_choices" ADD CONSTRAINT "order_choices_maid_id_fkey" FOREIGN KEY ("maid_id") REFERENCES "maids"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handoffs" ADD CONSTRAINT "handoffs_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
