CREATE TYPE "public"."category_kind" AS ENUM('fixed', 'variable');--> statement-breakpoint
CREATE TYPE "public"."planned_item_kind" AS ENUM('income', 'bill', 'contribution');--> statement-breakpoint
CREATE TYPE "public"."transaction_kind" AS ENUM('income', 'expense', 'contribution', 'withdrawal');--> statement-breakpoint
CREATE TABLE "account" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "balance_adjustments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reserve_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"date" date NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "balance_adjustments_amount_check" CHECK ("balance_adjustments"."amount" <> 0)
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"kind" "category_kind" NOT NULL,
	"is_card_bill" boolean DEFAULT false NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"color" text DEFAULT 'slate' NOT NULL,
	"icon" text DEFAULT 'tag' NOT NULL,
	CONSTRAINT "categories_name_check" CHECK ("categories"."name" <> ''),
	CONSTRAINT "categories_color_check" CHECK ("categories"."color" in ('slate', 'red', 'orange', 'amber', 'yellow', 'green', 'teal', 'cyan', 'blue', 'violet', 'purple', 'pink')),
	CONSTRAINT "categories_icon_check" CHECK ("categories"."icon" in ('tag', 'house', 'zap', 'heart-pulse', 'graduation-cap', 'repeat', 'shield', 'landmark', 'credit-card', 'shopping-cart', 'utensils', 'car', 'bus', 'fuel', 'plane', 'pill', 'party-popper', 'gamepad-2', 'film', 'music', 'coffee', 'wrench', 'wifi', 'smartphone', 'shirt', 'scissors', 'dumbbell', 'book-open', 'baby', 'paw-print', 'gift', 'sprout', 'briefcase', 'piggy-bank', 'ellipsis'))
);
--> statement-breakpoint
CREATE TABLE "opening_balance" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"amount" bigint NOT NULL,
	"date" date NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "opening_balance_id_check" CHECK ("opening_balance"."id")
);
--> statement-breakpoint
CREATE TABLE "partners" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"avatar_color" text NOT NULL,
	CONSTRAINT "partners_avatar_color_key" UNIQUE("avatar_color"),
	CONSTRAINT "partners_display_name_check" CHECK (btrim("partners"."display_name") <> ''),
	CONSTRAINT "partners_avatar_color_check" CHECK ("partners"."avatar_color" in ('teal', 'amber'))
);
--> statement-breakpoint
CREATE TABLE "planned_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"period" date NOT NULL,
	"kind" "planned_item_kind" NOT NULL,
	"name" text,
	"amount" bigint NOT NULL,
	"date" date NOT NULL,
	"earner_id" uuid,
	"category_id" uuid,
	"reserve_id" uuid,
	"copied_from" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "planned_items_copied_from_key" UNIQUE("copied_from"),
	CONSTRAINT "planned_items_period_check" CHECK (extract(day from "planned_items"."period") = 1),
	CONSTRAINT "planned_items_name_check" CHECK ("planned_items"."name" is null or btrim("planned_items"."name") <> ''),
	CONSTRAINT "planned_items_amount_check" CHECK ("planned_items"."amount" > 0),
	CONSTRAINT "planned_items_income_shape" CHECK ("planned_items"."kind" <> 'income' or ("planned_items"."name" is not null and "planned_items"."earner_id" is not null and "planned_items"."category_id" is null and "planned_items"."reserve_id" is null)),
	CONSTRAINT "planned_items_bill_shape" CHECK ("planned_items"."kind" <> 'bill' or ("planned_items"."name" is not null and "planned_items"."category_id" is not null and "planned_items"."earner_id" is null and "planned_items"."reserve_id" is null)),
	CONSTRAINT "planned_items_contribution_shape" CHECK ("planned_items"."kind" <> 'contribution' or ("planned_items"."reserve_id" is not null and "planned_items"."name" is null and "planned_items"."earner_id" is null and "planned_items"."category_id" is null))
);
--> statement-breakpoint
CREATE TABLE "reserves" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"color" text DEFAULT 'slate' NOT NULL,
	"icon" text DEFAULT 'piggy-bank' NOT NULL,
	"starting_balance" bigint DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reserves_name_check" CHECK ("reserves"."name" <> ''),
	CONSTRAINT "reserves_color_check" CHECK ("reserves"."color" in ('slate', 'red', 'orange', 'amber', 'yellow', 'green', 'teal', 'cyan', 'blue', 'violet', 'purple', 'pink')),
	CONSTRAINT "reserves_icon_check" CHECK ("reserves"."icon" in ('tag', 'house', 'zap', 'heart-pulse', 'graduation-cap', 'repeat', 'shield', 'landmark', 'credit-card', 'shopping-cart', 'utensils', 'car', 'bus', 'fuel', 'plane', 'pill', 'party-popper', 'gamepad-2', 'film', 'music', 'coffee', 'wrench', 'wifi', 'smartphone', 'shirt', 'scissors', 'dumbbell', 'book-open', 'baby', 'paw-print', 'gift', 'sprout', 'briefcase', 'piggy-bank', 'ellipsis')),
	CONSTRAINT "reserves_starting_balance_check" CHECK ("reserves"."starting_balance" >= 0)
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_key" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "sign_in_attempts" (
	"ip" text NOT NULL,
	"attempted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "transaction_kind" NOT NULL,
	"amount" bigint NOT NULL,
	"date" date NOT NULL,
	"period" date NOT NULL,
	"description" text,
	"category_id" uuid,
	"earner_id" uuid,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"spender_id" uuid DEFAULT '00000000-0000-0000-0000-000000000000',
	"reserve_id" uuid,
	"planned_item_id" uuid,
	CONSTRAINT "transactions_planned_item_id_key" UNIQUE("planned_item_id"),
	CONSTRAINT "transactions_period_check" CHECK (extract(day from "transactions"."period") = 1),
	CONSTRAINT "transactions_description_check" CHECK ("transactions"."description" is null or btrim("transactions"."description") <> ''),
	CONSTRAINT "transactions_income_shape" CHECK ("transactions"."kind" <> 'income' or ("transactions"."earner_id" is not null and "transactions"."category_id" is null and "transactions"."amount" > 0)),
	CONSTRAINT "transactions_expense_shape" CHECK ("transactions"."kind" <> 'expense' or ("transactions"."category_id" is not null and "transactions"."earner_id" is null and "transactions"."amount" <> 0)),
	CONSTRAINT "transactions_spender_only_on_expense" CHECK ("transactions"."kind" = 'expense' or "transactions"."spender_id" is null),
	CONSTRAINT "transactions_reserve_shape" CHECK ("transactions"."kind" not in ('contribution', 'withdrawal') or ("transactions"."reserve_id" is not null and "transactions"."amount" > 0 and "transactions"."category_id" is null and "transactions"."earner_id" is null and "transactions"."spender_id" is null)),
	CONSTRAINT "transactions_reserve_only_on_moves" CHECK ("transactions"."kind" in ('contribution', 'withdrawal') or "transactions"."reserve_id" is null)
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_key" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "balance_adjustments" ADD CONSTRAINT "balance_adjustments_reserve_id_fkey" FOREIGN KEY ("reserve_id") REFERENCES "public"."reserves"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "balance_adjustments" ADD CONSTRAINT "balance_adjustments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."partners"("user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partners" ADD CONSTRAINT "partners_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planned_items" ADD CONSTRAINT "planned_items_earner_id_fkey" FOREIGN KEY ("earner_id") REFERENCES "public"."partners"("user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planned_items" ADD CONSTRAINT "planned_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planned_items" ADD CONSTRAINT "planned_items_reserve_id_fkey" FOREIGN KEY ("reserve_id") REFERENCES "public"."reserves"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planned_items" ADD CONSTRAINT "planned_items_copied_from_fkey" FOREIGN KEY ("copied_from") REFERENCES "public"."planned_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_earner_id_fkey" FOREIGN KEY ("earner_id") REFERENCES "public"."partners"("user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."partners"("user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_spender_id_fkey" FOREIGN KEY ("spender_id") REFERENCES "public"."partners"("user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_reserve_id_fkey" FOREIGN KEY ("reserve_id") REFERENCES "public"."reserves"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_planned_item_id_fkey" FOREIGN KEY ("planned_item_id") REFERENCES "public"."planned_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "balance_adjustments_reserve_idx" ON "balance_adjustments" USING btree ("reserve_id");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_active_name_key" ON "categories" USING btree (lower("name")) WHERE archived_at is null;--> statement-breakpoint
CREATE UNIQUE INDEX "categories_one_card_bill_key" ON "categories" USING btree ("is_card_bill") WHERE is_card_bill;--> statement-breakpoint
CREATE INDEX "planned_items_period_idx" ON "planned_items" USING btree ("period","date");--> statement-breakpoint
CREATE UNIQUE INDEX "planned_items_one_contribution_per_reserve" ON "planned_items" USING btree ("period","reserve_id") WHERE kind = 'contribution';--> statement-breakpoint
CREATE UNIQUE INDEX "reserves_active_name_key" ON "reserves" USING btree (lower("name")) WHERE archived_at is null;--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sign_in_attempts_ip_idx" ON "sign_in_attempts" USING btree ("ip","attempted_at");--> statement-breakpoint
CREATE INDEX "transactions_period_idx" ON "transactions" USING btree ("period","date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "transactions_category_idx" ON "transactions" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "transactions_reserve_idx" ON "transactions" USING btree ("reserve_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");