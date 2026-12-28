FROM node:20-alpine
LABEL org.opencontainers.image.source="https://github.com/blureshot/foreclosure-auction-bid-calc" \
      org.opencontainers.image.description="Maximum bid, break-even bid and ROI for sheriff sales and foreclosure auctions. Offline CLI." \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY package.json LICENSE ./
COPY calc.js ./
COPY bin ./bin
USER node
ENTRYPOINT ["node", "/app/bin/auction-bid.js"]
CMD ["--help"]
