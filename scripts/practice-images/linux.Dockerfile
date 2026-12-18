# The image the Linux & Bash track runs in. Learners build the same image, so outputs match exactly.
FROM debian:bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends gawk curl iproute2 dnsutils jq procps psmisc file less tree bc python3 ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -s /bin/bash learner && mkdir /home/learner/work && chown learner:learner /home/learner/work
USER learner
WORKDIR /home/learner/work
ENV LANG=C.UTF-8 LC_ALL=C.UTF-8 TZ=UTC
CMD ["bash"]
