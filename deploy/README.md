# HexEarth test deployment

The dedicated Ubuntu VM serves a read-only snapshot through Nginx. The browser loads the same terrain endpoints as the local PostGIS viewer. Updating the local viewer or database does not update the site. Camera edits stay in the visitor's browser and are separate for HTTP and HTTPS.

Both [HTTP](http://207.246.85.2/) and [HTTPS](https://207.246.85.2/) serve the same content directly. HTTP is unencrypted. HTTPS uses a self-signed certificate for the VM's IPv4 address. Browsers warn unless they trust the certificate. The private key stays on the VM in /etc/nginx/hexearth-tls. Verification uses a copy of the public certificate retrieved over SSH without changing system trust.

## Update

Run from the repository root. Build and restart the local viewer on port 8126 with the current ASTER and 3DEP datasets first. The packager rejects a stale viewer. The SSH identity and pinned host key are local to this Mac in the Git-ignored .terrain directory. Keep them private and back them up securely before moving or deleting that directory. The Vultr API key is not needed for updates.

```sh
set -e
python3 deploy/package.py
target=root@207.246.85.2
digest=$(shasum -a 256 .terrain/hexearth.tar.gz | cut -d' ' -f1)
scp -i .terrain/vultr-ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=.terrain/vultr-hosts .terrain/hexearth.tar.gz deploy/install.sh deploy/hexearth.conf "$target:/root/hexearth/"
ssh -i .terrain/vultr-ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=.terrain/vultr-hosts "$target" "cd /root/hexearth && echo '$digest  hexearth.tar.gz' | sha256sum -c - && sh install.sh"
ssh -i .terrain/vultr-ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=.terrain/vultr-hosts "$target" 'cat /etc/nginx/hexearth-tls/server.crt' > .terrain/vultr-public.crt
python3 deploy/verify.py https://207.246.85.2 .terrain/vultr-public.crt
python3 deploy/verify.py http://207.246.85.2
```

The installer is for this dedicated machine only. It replaces the default Ubuntu Nginx site, opens ports 80 and 443 and switches /srv/hexearth to a directory named by package hash. Prior releases remain on disk. Verification checks for redirects and compares the HTML viewer, local OSM extract, ASTER TIFF and 23 lidar strips with the package.

The certificate lasts 365 days. Running the installer in its last seven days or after expiry reissues it with the same key. There is no scheduled renewal. Refresh the local public certificate after renewal.
