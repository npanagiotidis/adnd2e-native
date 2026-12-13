# Ιδιωτικές ενημερώσεις για το Foundry 14

## Στον υπολογιστή ανάπτυξης

Χρειάζονται Git και GitHub CLI. Κάνε αποσυμπίεση σε νέο φάκελο και άνοιξε PowerShell στο adnd2e-native όπου υπάρχει το system.json. Σύνδεση στον λογαριασμό npanagiotidis.

    gh auth login -h github.com --web
    gh auth status
    gh auth setup-git

Μόνο αν δεν έχει δημιουργηθεί ακόμη το ιδιωτικό repo, έλεγξε ότι στον φάκελο υπάρχουν μόνο τα αρχεία του πακέτου και εκτέλεσε μία φορά τις παρακάτω εντολές. Σταμάτησε σε οποιοδήποτε σφάλμα.

    git init -b main
    git add .github .gitignore scripts styles tests tools README.md SETUP.md system.json item.hbs record.hbs
    git status --short
    git commit -m "Foundry 14 private system 0.17.0"
    gh repo create npanagiotidis/adnd2e-native --private --source=. --remote=origin --push

Χρειάζεται να είναι ενεργό το GitHub Actions. Έλεγξε στο Actions ότι ολοκληρώθηκε το Private Foundry release και στο Releases ότι το v0.17.0 έχει system.json, system.zip και sha256.txt. Κάθε νέα έκδοση χρειάζεται μεγαλύτερο version στο system.json και push στο main. Δεν γίνεται αντικατάσταση υπάρχοντος tag.

## Στον server που τρέχει το Foundry

Χρειάζονται Node.js 24 και GitHub CLI. Κράτησε το tools εκτός του δημόσιου Data. Η υπηρεσία πρέπει να τρέχει σε λογαριασμό που έχει πρόσβαση ανάγνωσης στο ιδιωτικό repo. Για μόνιμη εγκατάσταση προτίμησε ξεχωριστό λογαριασμό με πρόσβαση μόνο για ανάγνωση. Μην ανεβάσεις tokens στο repo.

    gh auth login -h github.com --web
    gh release view -R npanagiotidis/adnd2e-native
    node tools/bridge.mjs

Εναλλακτικά άνοιξε το tools/start-updates.cmd. Κράτα το πρόγραμμα ανοιχτό κατά την εγκατάσταση και τα updates. Μην ανοίξεις θύρα στο firewall. Άλλες εφαρμογές στο ίδιο μηχάνημα μπορούν να διαβάσουν το πακέτο όσο τρέχει.

Κράτησε backup του world και του παλιού φακέλου system. Κλείσε το world. Για νέα εγκατάσταση πήγαινε Setup → Game Systems → Install System και βάλε στο Manifest URL το http://127.0.0.1:38172/system.json . Αν έχεις ήδη την 0.17.0 χωρίς manifest, με κλειστό τον server πάρε αντίγραφο του παλιού system.json και αντικατάστησε μόνο αυτό μία φορά με το system.json από το release της ίδιας έκδοσης. Κάνε επανεκκίνηση. Στις επόμενες εκδόσεις πάτησε Update στο Game Systems.

Ο updater χρησιμοποιεί μόνο τοπική διεύθυνση στον ίδιο server. Το ZIP ανάπτυξης δεν είναι ZIP εγκατάστασης Foundry. Το αρχείο για εγκατάσταση παράγεται από το GitHub Actions.
