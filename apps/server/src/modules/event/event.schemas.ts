import z from "zod"
import { DELIVERY_STATUS } from "@relay-ops/contracts"

export const destinationSchema = z.object({
  humanReadableId: z.string().min(1),
})

export const eventPayloadSchema = z.record(z.string(), z.json())

const externalIdSchema = z.string().min(1).max(256)

const createEventSchema = z.object({
  externalId: externalIdSchema,
  name: z.string().min(1),
  payload: eventPayloadSchema,
})

export const createEventBodySchema = z.object({
  event: createEventSchema,
  destinations: z
    .array(destinationSchema)
    .min(1)
    .refine(
      (destinations) => {
        const uniqueIds = new Set(destinations.map((d) => d.humanReadableId))
        return uniqueIds.size === destinations.length
      },
      { message: "Duplicate destinations are not allowed" },
    ),
})

export const eventDetailResponseSchema = z.object({
  event: z.object({
    id: z.string(),
    externalId: externalIdSchema,
    name: z.string(),
    createdAt: z.iso.datetime(),
    payload: eventPayloadSchema,
  }),

  deliveries: z.array(
    z.object({
      id: z.string(),
      status: z.enum(DELIVERY_STATUS),
      createdAt: z.iso.datetime(),
      destination: z.object({
        humanReadableId: z.string(),
      }),
    }),
  ),
})

export const getEventByExternalIdParamsSchema = z.object({
  externalId: externalIdSchema,
})
