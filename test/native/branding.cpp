// Tests the same UI loader and settings manager as KWin's generic script KCM.
#include <KAboutData>
#include <KConfigDialogManager>
#include <KConfigGroup>
#include <KConfigLoader>
#include <KLocalizedString>
#include <KLocalizedTranslator>
#include <KPluginMetaData>
#include <KSharedConfig>
#include <QApplication>
#include <QCheckBox>
#include <QClipboard>
#include <QComboBox>
#include <QDialog>
#include <QDialogButtonBox>
#include <QDir>
#include <QFile>
#include <QIcon>
#include <QKeySequence>
#include <QLabel>
#include <QLineEdit>
#include <QRegularExpression>
#include <QSignalSpy>
#include <QSpinBox>
#include <QTabWidget>
#include <QTest>
#include <QTextDocument>
#include <QUiLoader>
#include <QVBoxLayout>
#include <memory>
#include <stdexcept>

static void check(bool value, const char *message)
{
    if (!value) throw std::runtime_error(message);
}

template<typename T> static T *child(QWidget *form, const char *name)
{
    auto *result = form->findChild<T *>(QString::fromLatin1(name));
    check(result != nullptr, name);
    return result;
}

static std::unique_ptr<QWidget> loadForm(const QString &package)
{
    QFile file(package + "/contents/ui/config.ui");
    check(file.open(QIODevice::ReadOnly), "Cannot open packaged config.ui");
    QUiLoader ui;
    auto *form = ui.load(&file);
    if (!form) throw std::runtime_error(ui.errorString().toStdString());
    return std::unique_ptr<QWidget>(form);
}

// KWin's generic script KCM loads the form through this exact sequence, including a
// retranslation pass: see GenericScriptedConfig::createUi() in
// kwin/src/kcms/common/genericscriptedconfig.cpp.
static void testKWinLoading(const QString &package, const QString &directory)
{
    const auto metadata = KPluginMetaData::fromJsonFile(package + "/metadata.json");
    KLocalizedTranslator translator;
    QCoreApplication::installTranslator(&translator);
    translator.setTranslationDomain(metadata.value("X-KWin-Config-TranslationDomain"));

    QUiLoader uiLoader;
    uiLoader.setLanguageChangeEnabled(true);
    QFile file(package + "/contents/ui/config.ui");
    check(file.open(QIODevice::ReadOnly), "Cannot open packaged config.ui");
    auto *form = uiLoader.load(&file);
    if (!form) throw std::runtime_error(uiLoader.errorString().toStdString());
    translator.addContextToMonitor(form->objectName());
    QEvent languageChange(QEvent::LanguageChange);
    QCoreApplication::sendEvent(form, &languageChange);
    QApplication::processEvents();

    for (QComboBox *combo : form->findChildren<QComboBox *>()) {
        check(combo->count() > 0, "Combo box lost its items");
        for (int index = 0; index < combo->count(); ++index) {
            check(!combo->itemText(index).isEmpty(), "KWin's loading sequence blanked a combo item");
        }
        check(combo->currentIndex() >= 0, "KWin's loading sequence cleared a combo selection");
    }

    const auto fileName = directory + "/kwin-loading";
    auto config = KSharedConfig::openConfig(fileName, KConfig::SimpleConfig);
    KConfigGroup group(config, "Script-ktiler");
    group.writeEntry("ShortcutLayoutColumns", "Meta+X");
    group.writeEntry("DefaultLayout", "columns");
    group.sync();
    QFile schema(package + "/contents/config/main.xml");
    KConfigLoader settings(group, &schema);
    KConfigDialogManager manager(form, &settings);
    manager.updateWidgets();
    QApplication::processEvents();
    auto *shortcut = child<QLineEdit>(form, "kcfg_ShortcutLayoutColumns");
    auto *focusUp = child<QLineEdit>(form, "kcfg_ShortcutFocusUp");
    auto *canonical = child<QComboBox>(form, "kcfg_DefaultLayout");
    auto *gap = child<QSpinBox>(form, "kcfg_WindowGap");
    check(gap->value() == 0 && gap->minimum() == 0 && gap->maximum() == 256 && gap->suffix() == " px",
        "Wrong window gap default, range or unit");
    auto *edge = child<QSpinBox>(form, "kcfg_DisplayEdgeGap");
    auto *doubleGap = child<QCheckBox>(form, "kcfg_DoubleDisplayGap");
    check(edge->value() == 0 && edge->minimum() == 0 && edge->maximum() == 256 && edge->suffix() == " px",
        "Wrong edge gap default, range or unit");
    check(doubleGap->isChecked() && !doubleGap->isEnabled(), "Doubling should start checked but inactive");
    check(shortcut->text() == "Meta+X" && canonical->currentText() == "columns" && !manager.hasChanged(),
        "Existing settings did not load through KWin's loading sequence");
    const auto *tabs = child<QTabWidget>(form, "settingsTabs");
    check(tabs->currentIndex() == 0 && tabs->currentWidget() == child<QWidget>(form, "shortcutsTab")
        && tabs->widget(1) == child<QWidget>(form, "generalTab"), "Configure must open on Shortcuts, followed by General");
    shortcut->selectAll();
    QApplication::clipboard()->setText("Ctrl+Alt+F8");
    shortcut->paste();
    check(shortcut->text() == "Ctrl+Alt+F8" && manager.hasChanged(),
        "Pasting a shortcut did not update KDE settings");

    focusUp->selectAll();
    QTest::keyClicks(focusUp, "Alt+J");
    check(focusUp->text() == "Alt+J", "Typing a shortcut did not edit the field");
    focusUp->selectAll();
    QTest::keyClicks(focusUp, "Alt+W");
    check(focusUp->text() == "Alt+W" && shortcut->text() == "Ctrl+Alt+F8" && manager.hasChanged(),
        "Typing the old shortcut must leave the other pending edit intact");

    manager.updateSettings();
    config->reparseConfiguration();
    check(group.readEntry("ShortcutLayoutColumns", QString()) == "Ctrl+Alt+F8", "Wrong shortcut saved through KWin-style form");
    check(group.readEntry("DefaultLayout", QString("binary")) == "columns", "Wrong layout saved through KWin-style form");
    QCoreApplication::removeTranslator(&translator);
    // KWin keeps this form alive for the dialog's lifetime; delete the same way.
    form->deleteLater();
    QApplication::processEvents();
}

static void testLocalizedUi(const QString &package, const QString &language,
                            const QString &expectedShortcutsTab, const QString &expectedGeneralTab,
                            const QString &expectedBinaryLabel, const QString &expectedHelpHref)
{
    const auto metadata = KPluginMetaData::fromJsonFile(package + "/metadata.json");
    const auto domain = metadata.value("X-KWin-Config-TranslationDomain");
    check(domain == "kwin_script_ktiler", "Unexpected translation domain");

    KLocalizedString::setLanguages({language});
    KLocalizedTranslator translator;
    QCoreApplication::installTranslator(&translator);
    translator.setTranslationDomain(domain);

    QUiLoader uiLoader;
    uiLoader.setLanguageChangeEnabled(true);
    QFile file(package + "/contents/ui/config.ui");
    check(file.open(QIODevice::ReadOnly), "Cannot open packaged config.ui for localization test");
    auto *form = uiLoader.load(&file);
    if (!form) throw std::runtime_error(uiLoader.errorString().toStdString());
    translator.addContextToMonitor(form->objectName());
    QEvent languageChange(QEvent::LanguageChange);
    QCoreApplication::sendEvent(form, &languageChange);
    QApplication::processEvents();

    const auto *tabs = child<QTabWidget>(form, "settingsTabs");
    const auto *choice = child<QComboBox>(form, "layoutChoice");
    const auto *canonical = child<QComboBox>(form, "kcfg_DefaultLayout");
    const auto *shortcutHelp = child<QLabel>(form, "shortcutHelp");
    const auto *gap = child<QSpinBox>(form, "kcfg_WindowGap");

    check(tabs->tabText(0) == expectedShortcutsTab, "Shortcuts tab was not translated");
    check(tabs->tabText(1) == expectedGeneralTab, "General tab was not translated");
    check(choice->itemText(0) == expectedBinaryLabel, "Binary layout label was not translated");
    check(shortcutHelp->text().contains(expectedHelpHref), "Help link did not localize to language URL");
    check(canonical->itemText(0) == "binary" && canonical->itemText(1) == "columns"
        && canonical->itemText(2) == "horizontal", "Canonical layout keys must never be translated");
    check(gap->suffix() == " px", "Spinbox unit suffix changed unexpectedly");

    QCoreApplication::removeTranslator(&translator);
    KLocalizedString::setLanguages({});
    form->deleteLater();
    QApplication::processEvents();
}

static void testSettings(const QString &package, const QString &directory, const QString &mode)
{
    const auto fileName = directory + "/roundtrip-" + mode;
    auto config = KSharedConfig::openConfig(fileName, KConfig::SimpleConfig);
    KConfigGroup group(config, "Script-ktiler");
    group.writeEntry("ShortcutLayoutColumns", "Meta+X");
    group.writeEntry("DefaultLayout", mode);
    group.writeEntry("WindowGap", 7);
    group.writeEntry("DisplayEdgeGap", 8);
    group.writeEntry("DoubleDisplayGap", false);
    group.writeEntry("SpreadResize", false);
    group.writeEntry("RegisterShortcuts", false);
    group.writeEntry("UnrelatedFutureSetting", "keep");
    group.sync();

    QFile schema(package + "/contents/config/main.xml");
    KConfigLoader settings(group, &schema);
    auto form = loadForm(package);
    KConfigDialogManager manager(form.get(), &settings);
    manager.updateWidgets();
    QApplication::processEvents();
    auto *shortcut = child<QLineEdit>(form.get(), "kcfg_ShortcutLayoutColumns");
    const QString defaultColumns = "Alt+@";
    auto *canonical = child<QComboBox>(form.get(), "kcfg_DefaultLayout");
    auto *choice = child<QComboBox>(form.get(), "layoutChoice");
    auto *gap = child<QSpinBox>(form.get(), "kcfg_WindowGap");
    auto *edge = child<QSpinBox>(form.get(), "kcfg_DisplayEdgeGap");
    auto *doubleGap = child<QCheckBox>(form.get(), "kcfg_DoubleDisplayGap");
    auto *spread = child<QCheckBox>(form.get(), "kcfg_SpreadResize");
    check(!choice->isEditable(), "Layout dropdown must not accept free text");
    check(shortcut->text() == "Meta+X", "Existing shortcut did not load");
    check(canonical->currentText() == mode, "Existing lowercase layout did not load");
    check(choice->currentIndex() == canonical->currentIndex(), "Friendly label did not synchronize on load");
    check(gap->value() == 7, "Saved window gap did not load");
    check(edge->value() == 8 && !doubleGap->isChecked() && doubleGap->isEnabled(), "Saved edge settings did not load");
    check(!spread->isChecked() && !manager.hasChanged(), "Opening settings marked them dirty");
    QSignalSpy modified(&manager, &KConfigDialogManager::widgetModified);

    // Exercise every visible choice, dirty tracking, and canonical String save.
    for (int index = 0; index < choice->count(); ++index) {
        const auto previousSignals = modified.size();
        const auto previousIndex = choice->currentIndex();
        choice->setCurrentIndex(index);
        check(canonical->currentIndex() == index, "Visible layout did not update canonical value");
        if (previousIndex != index) {
            check(modified.size() > previousSignals && manager.hasChanged(), "Layout change did not notify KDE");
        }
        manager.updateSettings();
        config->reparseConfiguration();
        check(group.readEntry("DefaultLayout", QString("binary")) == canonical->itemText(index), "Saved layout is not canonical");
        check(!manager.hasChanged(), "Apply did not clear dirty state");
    }
    const auto beforeShortcut = modified.size();
    shortcut->clear();
    check(modified.size() > beforeShortcut && manager.hasChanged(), "Clearing shortcut did not notify KDE");
    manager.updateSettings();
    config->reparseConfiguration();
    check(group.hasKey("ShortcutLayoutColumns") && group.readEntry("ShortcutLayoutColumns", defaultColumns).isEmpty(),
        "Blank shortcut was not persisted as unbound");
    spread->setChecked(true);
    check(manager.hasChanged(), "Checkbox change did not mark dirty");
    manager.updateSettings();
    config->reparseConfiguration();
    check(group.readEntry("SpreadResize", true), "Checkbox did not save");
    gap->setValue(12);
    check(manager.hasChanged(), "Window gap change did not enable Apply");
    manager.updateSettings();
    config->reparseConfiguration();
    check(group.readEntry("WindowGap", 0) == 12, "Window gap did not save");
    edge->setValue(0);
    check(!doubleGap->isEnabled() && !doubleGap->isChecked(), "Zero gap should disable and preserve the checkbox");
    edge->setValue(1);
    edge->setValue(9);
    check(doubleGap->isEnabled() && manager.hasChanged(), "Nonzero gap should enable the checkbox and Apply");
    doubleGap->click();
    manager.updateSettings();
    config->reparseConfiguration();
    check(group.readEntry("DisplayEdgeGap", 0) == 9 && group.readEntry("DoubleDisplayGap", true),
        "Display gap settings did not save");

    choice->setCurrentIndex(0);
    gap->setValue(3);
    doubleGap->click();
    edge->setValue(0);
    shortcut->setText("Meta+X");
    manager.updateWidgets(); // Reset/cancel path: restore last applied values.
    check(gap->value() == 12, "Reset did not restore the saved window gap");
    check(edge->value() == 9 && doubleGap->isEnabled() && doubleGap->isChecked(), "Reset did not restore edge settings");
    check(choice->currentIndex() == 2 && shortcut->text().isEmpty() && !manager.hasChanged(), "Reset failed");
    manager.updateWidgetsDefault();
    check(edge->value() == 0 && !doubleGap->isEnabled() && doubleGap->isChecked(), "Wrong edge gap defaults");
    check(choice->currentIndex() == 0 && canonical->currentText() == "binary", "Defaults did not synchronize labels");
    check(child<QLineEdit>(form.get(), "kcfg_ShortcutLayoutBinary")->text() == "Alt+!"
            && shortcut->text() == defaultColumns
            && child<QLineEdit>(form.get(), "kcfg_ShortcutLayoutHorizontal")->text() == "Alt+#"
            && spread->isChecked() && gap->value() == 0 && manager.isDefault(),
        "Wrong factory defaults");
    check(manager.hasChanged(), "Defaults did not enable Apply");
    config->reparseConfiguration();
    check(group.readEntry("DefaultLayout", QString()) == "horizontal", "Defaults saved before Apply");
    manager.updateWidgets(); // Cancel the Defaults action.
    check(choice->currentIndex() == 2 && shortcut->text().isEmpty() && !manager.hasChanged(), "Reset after Defaults failed");
    manager.updateWidgetsDefault();
    manager.updateSettings();
    config->reparseConfiguration();
    check(group.readEntry("DefaultLayout", QString("binary")) == "binary", "Applying Defaults failed");
    check(group.readEntry("WindowGap", 0) == 0, "Applying the default window gap failed");
    check(group.readEntry("ShortcutLayoutColumns", defaultColumns) == defaultColumns, "Applying default shortcut failed");
    check(!group.readEntry("RegisterShortcuts", true), "Hidden existing setting was overwritten");
    check(group.readEntry("UnrelatedFutureSetting", QString()) == "keep", "Unrelated setting was overwritten");
}

static void screenshot(const QString &package, const QString &directory, bool dark)
{
    if (dark) {
        auto palette = QApplication::palette();
        palette.setColor(QPalette::Window, QColor("#24262b"));
        palette.setColor(QPalette::WindowText, QColor("#eff0f1"));
        palette.setColor(QPalette::Base, QColor("#1b1d21"));
        palette.setColor(QPalette::AlternateBase, QColor("#303238"));
        palette.setColor(QPalette::Text, QColor("#eff0f1"));
        palette.setColor(QPalette::Button, QColor("#303238"));
        palette.setColor(QPalette::ButtonText, QColor("#eff0f1"));
        palette.setColor(QPalette::Link, QColor("#70b7ff"));
        QApplication::setPalette(palette);
    }
    QDialog dialog;
    dialog.setWindowTitle("Configure ktiler");
    auto *layout = new QVBoxLayout(&dialog);
    QFile schema(package + "/contents/config/main.xml");
    KConfigLoader settings(directory + "/preview-settings", &schema);
    auto form = loadForm(package);
    KConfigDialogManager manager(form.get(), &settings);
    manager.updateWidgets();
    auto *canonical = child<QComboBox>(form.get(), "kcfg_DefaultLayout");
    auto *tabs = child<QTabWidget>(form.get(), "settingsTabs");
    layout->addWidget(form.release());
    auto *buttons = new QDialogButtonBox(QDialogButtonBox::Help | QDialogButtonBox::Reset |
        QDialogButtonBox::RestoreDefaults | QDialogButtonBox::Ok | QDialogButtonBox::Apply | QDialogButtonBox::Cancel);
    layout->addWidget(buttons);
    dialog.adjustSize();
    dialog.show();
    QApplication::processEvents();
    check(!canonical->isVisible(), "Canonical value control must remain hidden");
    check(dialog.grab().save(directory + (dark ? "/shortcuts-dark.png" : "/shortcuts-light.png")), "Shortcut screenshot failed");
    tabs->setCurrentWidget(child<QWidget>(&dialog, "generalTab"));
    QApplication::processEvents();
    check(dialog.grab().save(directory + (dark ? "/configure-dark.png" : "/configure-light.png")), "General screenshot failed");
    check(dialog.width() < 800 && dialog.height() < 700, "Configure dialog is too large");
}

int main(int argc, char **argv)
{
    QApplication app(argc, argv);
    try {
        check(argc == 4, "Usage: branding PACKAGE TEMPORARY_DIRECTORY VERSION");
        check(qEnvironmentVariable("KTILER_ISOLATED") == "1", "Refusing to run outside isolated settings");
        const QString package = QString::fromLocal8Bit(argv[1]);
        const QString directory = QString::fromLocal8Bit(argv[2]);
        testKWinLoading(package, directory);
        testLocalizedUi(package, QStringLiteral("de"),
            QString::fromUtf8("Tastenkürzel"), QString::fromUtf8("Allgemein"),
            QString::fromUtf8("Binär"), QStringLiteral("https://ktiler.org/de/help/#shortcuts"));
        testLocalizedUi(package, QStringLiteral("ja"),
            QString::fromUtf8("ショートカット"), QString::fromUtf8("一般"),
            QString::fromUtf8("二分"), QStringLiteral("https://ktiler.org/ja/help/#shortcuts"));
        testLocalizedUi(package, QStringLiteral("sv"),
            QString::fromUtf8("Genvägar"), QString::fromUtf8("Allmänt"),
            QString::fromUtf8("Binär"), QStringLiteral("https://ktiler.org/sv/help/#shortcuts"));
        for (const auto &mode : {"binary", "columns", "horizontal"}) testSettings(package, directory, mode);
        {
            QFile schema(package + "/contents/config/main.xml");
            KConfigLoader defaults(directory + "/fresh-settings", &schema);
            auto form = loadForm(package);
            KConfigDialogManager manager(form.get(), &defaults);
            manager.updateWidgets();
            check(!manager.hasChanged() && manager.isDefault(), "Fresh installation has incorrect defaults");
            check(child<QComboBox>(form.get(), "layoutChoice")->currentIndex() == 0, "Fresh layout is not Binary");
            check(!child<QCheckBox>(form.get(), "kcfg_DebugLogging")->isChecked(), "Debug logging must default off");
            check(child<QLineEdit>(form.get(), "kcfg_ShortcutPause")->text() == "Alt+Shift+K", "Wrong pause/resume shortcut default");
            const auto shortcuts = form->findChildren<QLineEdit *>(QRegularExpression("^kcfg_Shortcut"));
            check(shortcuts.size() == 14, "Expected one text field per shortcut");
            for (auto *shortcut : shortcuts) {
                const auto *item = defaults.KConfigSkeleton::findItem(shortcut->objectName().mid(5));
                check(item && item->isEqual(shortcut->text()) && QKeySequence(shortcut->text()).count() == 1,
                    "Shortcut needs its configured default");
                check(!shortcut->isReadOnly() && shortcut->isClearButtonEnabled() && !shortcut->placeholderText().isEmpty(),
                    "Shortcut field must allow editing and clearing and explain the blank state");
            }
        }

        const auto metadata = KPluginMetaData::fromJsonFile(package + "/metadata.json");
        check(metadata.isValid() && metadata.pluginId() == "ktiler", "Plugin identity changed");
        check(metadata.iconName() == "ktiler", "Wrong icon metadata");
        check(metadata.version() == QString::fromLatin1(argv[3]), "Wrong branded version");
        check(metadata.description() == "Keyboard-driven window tiling for KDE, with flexible layouts and seamless resizing.", "Wrong description");
        check(metadata.copyrightText() == QString::fromUtf8("© 2026 Jordan Arsenault"), "Wrong copyright");
        check(metadata.authors().size() == 1, "Missing author");
        check(metadata.authors().first().name() == "Jordan Arsenault", "Wrong author");
        check(metadata.authors().first().emailAddress() == "jordan@ktiler.org", "Wrong author email");
        check(metadata.authors().first().webAddress() == "https://jordanarseno.com", "Wrong author website");
        check(metadata.website() == "https://ktiler.org", "Wrong project website");
        check(metadata.bugReportUrl() == "https://github.com/jars/ktiler/issues", "Wrong bug report URL");
        check(metadata.license() == "MIT" && metadata.licenseText().contains("Permission is hereby granted"), "KDE MIT license viewer unavailable");
        QIcon::setThemeName("hicolor");
        qInfo() << "Icon theme search paths:" << QIcon::themeSearchPaths();
        check(QIcon::hasThemeIcon("ktiler"), "Installed themed icon is not discoverable");
        const auto icon = QIcon::fromTheme(metadata.iconName());
        check(!icon.pixmap(24, 24).isNull() && !icon.pixmap(64, 64).isNull(), "List/About icon failed to render");
        check(icon.pixmap(64, 64).save(directory + "/about-icon.png"), "Icon screenshot failed");

        auto form = loadForm(package);
        const auto *header = child<QLabel>(form.get(), "brandHeader");
        const auto match = QRegularExpression("src=\"([^\"]+)\"").match(header->text());
        check(match.hasMatch() && match.captured(1).startsWith("data:image/png;base64,"), "Wordmark is not portable");
        QTextDocument document;
        document.setHtml(header->text());
        const auto resource = document.resource(QTextDocument::ImageResource, QUrl(match.captured(1)));
        check(!resource.isNull(), "Qt could not decode embedded wordmark");
        for (const auto *name : {"shortcutHelp", "layoutHelp", "gapHelp", "edgeGapHelp", "spreadHelp", "projectLinks"}) {
            check(child<QLabel>(form.get(), name)->openExternalLinks(), "Help link cannot open a browser");
        }
        screenshot(package, directory, false);
        screenshot(package, directory, true);
        qInfo("PASS: KDE configuration round-trips, dirty tracking, Reset/Defaults, metadata, MIT viewer, themed icon, and embedded wordmark.");
    } catch (const std::exception &error) {
        qCritical("%s", error.what());
        return 1;
    }
    return 0;
}
