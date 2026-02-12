FROM python:3.13-alpine

WORKDIR /sandbox

COPY verify.py .

RUN adduser -D -s /bin/sh sandboxuser
USER sandboxuser

ENTRYPOINT ["python", "/sandbox/verify.py"]
