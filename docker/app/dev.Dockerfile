FROM node:22-bookworm

ARG UID
ARG GID
ARG USER
ARG S6_OVERLAY_VERSION=3.2.1.0

ADD https://github.com/just-containers/s6-overlay/releases/download/v${S6_OVERLAY_VERSION}/s6-overlay-noarch.tar.xz /tmp
ADD https://github.com/just-containers/s6-overlay/releases/download/v${S6_OVERLAY_VERSION}/s6-overlay-x86_64.tar.xz /tmp

RUN groupmod -g ${GID} -n ${USER} node \
    && usermod -m -u ${UID} -g ${GID} -l ${USER} -d /home/${USER} node \
    && apt-get update \
    && apt-get install -y \
        bash-completion \
        git \
        git-flow \
        gnupg2 \
        libasound2 \
        libatk1.0-0 \
        libatk-bridge2.0-0 \
        libcups2 \
        libdbus-1-3 \
        libgtk-3-0 \
        libnss3 \
        sshpass \
        sudo \
        vim \
        waypipe \
        xz-utils \
    && tar -C / -Jxpf /tmp/s6-overlay-noarch.tar.xz \
    && tar -C / -Jxpf /tmp/s6-overlay-x86_64.tar.xz \
    && echo ${USER} ALL=\(root\) NOPASSWD:ALL > /etc/sudoers.d/${USER} \
    && chmod 0440 /etc/sudoers.d/${USER} \
    && mkdir /home/${USER}/app \
    && chown -R ${UID}:${GID} /home/${USER}/app

COPY docker/app/configs/s6 /etc/s6-overlay/s6-rc.d/

WORKDIR /home/${USER}/app

USER ${USER}

COPY --chown=${UID}:${GID} package.json package-lock.json ./

RUN npm install

USER root

RUN chown root /home/${USER}/app/node_modules/electron/dist/chrome-sandbox \
    && chmod 4755 /home/${USER}/app/node_modules/electron/dist/chrome-sandbox

ENTRYPOINT [ "/init" ]

CMD [ "sleep", "infinity" ]
