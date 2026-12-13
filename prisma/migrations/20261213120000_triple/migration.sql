-- CreateTable
CREATE TABLE "Triple" (
    "id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "predicate" TEXT NOT NULL,
    "object" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Triple_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Triple_subject_predicate_idx" ON "Triple"("subject", "predicate");

-- CreateIndex
CREATE INDEX "Triple_object_idx" ON "Triple"("object");

-- CreateIndex
CREATE INDEX "Triple_updatedById_idx" ON "Triple"("updatedById");

-- CreateIndex
CREATE UNIQUE INDEX "Triple_subject_predicate_object_key" ON "Triple"("subject", "predicate", "object");

-- AddForeignKey
ALTER TABLE "Triple" ADD CONSTRAINT "Triple_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
