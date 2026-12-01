import { CLIENT_SCOPES } from "@relay-ops/contracts"
import { authErrorResponseSchema } from "@/shared/auth/auth-error"
import { requireScopes } from "@/shared/auth/require-scopes"
import { domainErrorResponseSchema } from "@/shared/errors/error-response"
import {
  createEventBodySchema,
  eventDetailResponseSchema,
  eventPayloadSchema,
  getEventByExternalIdParamsSchema,
} from "./event.schemas"
import { createEvent, findEventByExternalId } from "./event.service"

import type { Delivery, Destination, Event } from "@relay-ops/app-db"
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod"
import type z from "zod"

type EventDetailResponse = z.infer<typeof eventDetailResponseSchema>

type MapEventDetailResponseParams = {
  event: Pick<Event, "id" | "externalId" | "name" | "createdAt" | "payload">
  deliveries: (Pick<Delivery, "id" | "status" | "createdAt"> & {
    destination: Pick<Destination, "humanReadableId">
  })[]
}

function mapEventDetailResponse(
  params: MapEventDetailResponseParams,
): EventDetailResponse {
  const { event, deliveries } = params

  return {
    event: {
      id: event.id,
      externalId: event.externalId,
      name: event.name,
      createdAt: event.createdAt.toISOString(),
      payload: eventPayloadSchema.parse(event.payload),
    },
    deliveries: deliveries.map((delivery) => ({
      id: delivery.id,
      status: delivery.status,
      createdAt: delivery.createdAt.toISOString(),
      destination: {
        humanReadableId: delivery.destination.humanReadableId,
      },
    })),
  }
}

export const eventRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.route({
    method: "POST",
    url: "/events",
    bodyLimit: 64 * 1024, // 64 KiB in bytes
    onRequest: requireScopes([CLIENT_SCOPES.EVENTS_WRITE]),
    schema: {
      tags: ["events"],
      body: createEventBodySchema,
      response: {
        200: eventDetailResponseSchema,
        201: eventDetailResponseSchema,
        401: authErrorResponseSchema,
        403: authErrorResponseSchema,
        409: domainErrorResponseSchema,
        422: domainErrorResponseSchema,
      },
    },
    handler: async (request, reply) => {
      const { organizationId } = request.principal
      const logContext = {
        organizationId,
        externalId: request.body.event.externalId,
      }
      request.log = request.log.child(logContext)
      reply.log = reply.log.child(logContext)

      const result = await createEvent({
        organizationId,
        requested: request.body,
        logger: request.log,
      })

      for (const delivery of result.deliveries) {
        request.log.info(
          {
            eventId: result.event.id,
            deliveryId: delivery.id,
            outcome: result.kind,
          },
          "Event delivery recorded",
        )
      }

      return reply
        .status(result.kind === "created" ? 201 : 200)
        .send(mapEventDetailResponse(result))
    },
  })

  fastify.route({
    method: "GET",
    url: "/events/:externalId",
    onRequest: requireScopes([CLIENT_SCOPES.EVENTS_READ]),
    schema: {
      tags: ["events"],
      params: getEventByExternalIdParamsSchema,
      response: {
        200: eventDetailResponseSchema,
        401: authErrorResponseSchema,
        403: authErrorResponseSchema,
        404: domainErrorResponseSchema,
      },
    },
    handler: async (request, reply) => {
      const { organizationId } = request.principal
      const { externalId } = request.params

      const logContext = {
        organizationId,
        externalId,
      }
      request.log = request.log.child(logContext)
      reply.log = reply.log.child(logContext)

      const res = await findEventByExternalId({
        organizationId,
        externalId,
      })

      return reply.status(200).send(
        mapEventDetailResponse({
          event: res.event,
          deliveries: res.deliveries,
        }),
      )
    },
  })
}
