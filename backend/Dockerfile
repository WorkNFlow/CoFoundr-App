FROM golang:alpine AS builder

ENV GOTOOLCHAIN=auto
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /cofoundr-server ./cmd/server
RUN CGO_ENABLED=0 GOOS=linux go build -o /cofoundr-seed ./cmd/seed

FROM alpine:3.21
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=builder /cofoundr-server /app/server
COPY --from=builder /cofoundr-seed /app/seed

EXPOSE 8080
CMD ["/app/server"]
