#!/bin/sh
# Backup diário da API do DnF (roda no NAS, em /srv/apps/dnf-api/backup.sh, pelo cron do usuário):
#   30 3 * * * /srv/apps/dnf-api/backup.sh >> /srv/apps/dnf-api/backups/backup.log 2>&1
# Guarda um dump do Postgres e os avatares (files/) em backups/, e apaga o que passou de KEEP_DAYS (padrão 14).
# Restaurar o banco: docker exec -i dnf-postgres pg_restore -U dnf -d dnf --clean --if-exists < backups/dnf-AAAAMMDDHHMM.dump
set -eu
cd "$(dirname "$0")"
keep=${KEEP_DAYS:-14}
stamp=$(date +%Y%m%d%H%M)
mkdir -p backups

# Escreve num arquivo temporário e só renomeia no fim: um backup pela metade nunca fica com cara de bom.
docker exec dnf-postgres pg_dump -U dnf -Fc dnf > "backups/.dnf-$stamp.dump.part"
mv "backups/.dnf-$stamp.dump.part" "backups/dnf-$stamp.dump"
tar -czf "backups/.files-$stamp.tgz.part" files
mv "backups/.files-$stamp.tgz.part" "backups/files-$stamp.tgz"

find backups -maxdepth 1 -type f \( -name 'dnf-*.dump' -o -name 'files-*.tgz' \) -mtime +"$keep" -delete
echo "$(date '+%F %T') ok: dnf-$stamp.dump ($(du -h "backups/dnf-$stamp.dump" | cut -f1)), files-$stamp.tgz ($(du -h "backups/files-$stamp.tgz" | cut -f1))"
