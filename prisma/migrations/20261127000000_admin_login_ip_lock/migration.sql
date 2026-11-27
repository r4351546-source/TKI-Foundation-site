CREATE TABLE "AdminLoginAttempt" (
    "ipHash" TEXT NOT NULL,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "blockedUntil" TIMESTAMP(3),
    CONSTRAINT "AdminLoginAttempt_pkey" PRIMARY KEY ("ipHash")
);
