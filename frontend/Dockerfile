# ---- Build stage ----
FROM node:20-alpine AS build

WORKDIR /app

# URL publique du backend, injectee au moment du build (CRA embarque la valeur)
ARG REACT_APP_BACKEND_URL
ENV REACT_APP_BACKEND_URL=$REACT_APP_BACKEND_URL

# yarn.lock est optionnel (glob) mais recommande pour des builds reproductibles
COPY package.json yarn.lock* ./
RUN yarn install --network-timeout 600000

COPY . .
RUN yarn build

# ---- Runtime stage ----
FROM nginx:alpine

COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
