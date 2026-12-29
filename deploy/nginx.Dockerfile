FROM alpine:3.22
RUN apk add --no-cache nginx nginx-mod-http-brotli
COPY deploy/nginx.conf /etc/nginx/nginx.conf
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
