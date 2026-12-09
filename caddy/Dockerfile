# Caddy with the Cloudflare DNS module: lets Caddy get a Let's Encrypt
# certificate through a DNS-01 challenge, without ports 80/443.
FROM caddy:2-builder AS builder
RUN xcaddy build --with github.com/caddy-dns/cloudflare

FROM caddy:2-alpine
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
