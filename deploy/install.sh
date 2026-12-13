#!/bin/sh
# Run as root on the dedicated Ubuntu VM from the deployment directory.
set -eu
test "$(id -u)" = 0
test -f hexearth.tar.gz
test -f hexearth.conf
export DEBIAN_FRONTEND=noninteractive
if ! command -v nginx >/dev/null; then
    apt-get -o DPkg::Lock::Timeout=180 update -qq
    apt-get -o DPkg::Lock::Timeout=180 install -y -qq nginx openssl
fi
ip=207.246.85.2
tls=/etc/nginx/hexearth-tls
install -d -m 700 "$tls"
# Keep the private key on the VM and reuse the certificate across updates.
if [ ! -s "$tls/server.key" ]; then
    (umask 077; openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out "$tls/server.key")
fi
if [ ! -s "$tls/server.crt" ] || ! openssl x509 -in "$tls/server.crt" -checkend 604800 -noout; then
    openssl req -new -x509 -sha256 -days 365 -key "$tls/server.key" \
        -subj "/CN=$ip" -addext "subjectAltName=IP:$ip" \
        -addext "basicConstraints=critical,CA:FALSE" \
        -addext "keyUsage=critical,digitalSignature" -addext "extendedKeyUsage=serverAuth" \
        -out "$tls/server.crt.next"
    mv "$tls/server.crt.next" "$tls/server.crt"
fi
openssl verify -trusted "$tls/server.crt" -verify_ip "$ip" -purpose sslserver "$tls/server.crt"
digest=$(sha256sum hexearth.tar.gz | cut -d' ' -f1)
dest="/srv/hexearth-$digest"
if [ "$(readlink /srv/hexearth || true)" != "$dest" ]; then
    mkdir -p "$dest"
    tar -xzf hexearth.tar.gz --no-same-owner -C "$dest"
fi
test -s "$dest/index.html"
test -s "$dest/api/elevation/ASTGTMV003_N36W113_dem.tif"
test "$(find "$dest/api/3dep" -name '*.f32' -size 8388608c | wc -l)" -eq 23
ln -sfn "$dest" /srv/hexearth.next
mv -Tf /srv/hexearth.next /srv/hexearth
install -m 644 hexearth.conf /etc/nginx/sites-available/hexearth
ln -sfn /etc/nginx/sites-available/hexearth /etc/nginx/sites-enabled/hexearth
if [ "$(readlink /etc/nginx/sites-enabled/default)" = /etc/nginx/sites-available/default ]; then
    unlink /etc/nginx/sites-enabled/default
fi
nginx -t
systemctl enable --now nginx
systemctl reload nginx
if command -v ufw >/dev/null && ufw status | grep -q '^Status: active'; then
    ufw allow 80/tcp
    ufw allow 443/tcp
fi
curl -fsS http://127.0.0.1/ | cmp - "$dest/index.html"
curl -fsS --retry 3 --retry-connrefused --cacert "$tls/server.crt" \
    --connect-to "$ip:443:127.0.0.1:443" "https://$ip/" | cmp - "$dest/index.html"
