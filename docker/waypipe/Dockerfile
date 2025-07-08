FROM debian:bookworm

ARG UID
ARG GID
ARG USER
ARG PASS
ARG S6_OVERLAY_VERSION=3.2.1.0

ENV XDG_RUNTIME_DIR=/run/user/${UID}

ADD https://github.com/just-containers/s6-overlay/releases/download/v${S6_OVERLAY_VERSION}/s6-overlay-noarch.tar.xz /tmp
ADD https://github.com/just-containers/s6-overlay/releases/download/v${S6_OVERLAY_VERSION}/s6-overlay-x86_64.tar.xz /tmp

RUN groupadd -g ${GID} ${USER} \
    && useradd -m -u ${UID} -g ${GID} ${USER} \
    && echo ${USER}:${PASS} | chpasswd \
    && apt-get update \
    && apt-get install -y \
        openssh-server \
        sudo \
        waypipe \
        xz-utils \
    && tar -C / -Jxpf /tmp/s6-overlay-noarch.tar.xz \
    && tar -C / -Jxpf /tmp/s6-overlay-x86_64.tar.xz \
    && echo ${USER} ALL=\(root\) NOPASSWD:ALL > /etc/sudoers.d/${USER} \
    && chmod 0440 /etc/sudoers.d/${USER} \
    && rm -rf /var/lib/apt/lists/*

COPY configs/s6 /etc/s6-overlay/s6-rc.d/
COPY configs/ssh /etc/ssh/

HEALTHCHECK --interval=30s --timeout=3s --start-period=3s --retries=3 \
    CMD find /tmp -type s | grep -q ${WAYPIPE_CLIENT_SOCKET} || exit 1

ENTRYPOINT [ "/init" ]
