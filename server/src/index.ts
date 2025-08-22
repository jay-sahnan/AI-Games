import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { z } from "zod";



import startConnect4StreamRouter from "./routes/startConnect4Stream";

import { withStagehand } from "./utils/withStagehand";

dotenv.config();

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(cors());

app.post("/act", async (req: Request, res: Response) => {
  const schema = z.object({
    url: z.string().url().optional(),
    instruction: z.string().min(1),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  try {
    const result = await withStagehand(async (page) => {
      if (parse.data.url) {
        await page.goto(parse.data.url);
      }
      const actResult = await page.act(parse.data.instruction);
      return { actResult };
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Unknown error" });
  }
});

// POST /observe — ask Stagehand what it can do next.
// Body: { url?: string, instruction: string }
app.post("/observe", async (req: Request, res: Response) => {
  const schema = z.object({
    url: z.string().url().optional(),
    instruction: z.string().min(1),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  try {
    const result = await withStagehand(async (page) => {
      if (parse.data.url) {
        await page.goto(parse.data.url);
      }
      const suggestions = await page.observe(parse.data.instruction);
      return { suggestions };
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Unknown error" });
  }
});

// POST /extract — extract structured data from the page using Zod schema.
// Body: { url?: string, instruction: string, schema: any }
app.post("/extract", async (req: Request, res: Response) => {
  const schema = z.object({
    url: z.string().url().optional(),
    instruction: z.string().min(1),
    // Accept a Zod-like schema definition as JSON; demo supports flat string fields only
    schema: z.record(z.string()).optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  try {
    const result = await withStagehand(async (page) => {
      if (parse.data.url) {
        await page.goto(parse.data.url);
      }

      // Build a simple Zod schema at runtime from keys provided
      const keys = Object.keys(parse.data.schema ?? { value: "string" });
      const dynamicSchema = z.object(
        keys.reduce<Record<string, z.ZodString>>((acc, key) => {
          acc[key] = z.string();
          return acc;
        }, {})
      );

      const extraction = await page.extract({
        instruction: parse.data.instruction,
        schema: dynamicSchema,
      });
      return { data: extraction };
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Unknown error" });
  }
});



app.use(startConnect4StreamRouter);

const port = Number(process.env.PORT || 8787);
app.listen(port, () => {
  console.log(`Stagehand server listening on http://localhost:${port}`);
});


