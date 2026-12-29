package org.openelisglobal.reports.action.implementation;

import static org.junit.Assert.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import jakarta.annotation.PreDestroy;
import java.util.List;
import java.util.Locale;
import org.junit.After;
import org.junit.Test;
import org.openelisglobal.AppTestConfig;
import org.openelisglobal.BaseTestConfig;
import org.openelisglobal.BaseWebContextSensitiveTest;
import org.openelisglobal.IsolatedDatabase;
import org.openelisglobal.analysis.valueholder.Analysis;
import org.openelisglobal.localization.valueholder.Localization;
import org.openelisglobal.reports.action.implementation.reportBeans.HaitiHIVSummaryData;
import org.openelisglobal.result.service.ResultService;
import org.openelisglobal.result.valueholder.Result;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.util.ReflectionTestUtils;
import org.testcontainers.containers.PostgreSQLContainer;

/**
 * The HIV summary counts the same results in every language. The CD4 test has
 * the names it has in a new installation.
 */
@ContextConfiguration(inheritLocations = false, classes = { AppTestConfig.class,
        IndicatorHIVTestNameLanguageTest.TestConfig.class })
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@IsolatedDatabase
public class IndicatorHIVTestNameLanguageTest extends BaseWebContextSensitiveTest {

    @Configuration
    public static class TestConfig extends BaseTestConfig {
        private final PostgreSQLContainer<?> database = new PostgreSQLContainer<>("postgres:14.4");

        @Override
        protected PostgreSQLContainer<?> databaseContainer() {
            return database;
        }

        @PreDestroy
        public void stopDatabase() {
            database.stop();
        }
    }

    @After
    public void resetLocale() {
        LocaleContextHolder.resetLocaleContext();
    }

    @Test
    public void countsALowCd4ForAFrenchUser() {
        assertEquals(1, summaryOfALowCd4(Locale.FRENCH).getPositive());
    }

    @Test
    public void countsALowCd4ForAnEnglishUser() {
        HaitiHIVSummaryData summary = summaryOfALowCd4(Locale.ENGLISH);

        assertEquals("CD4 Absolute count (mm3)", summary.getTestName());
        assertEquals(1, summary.getPositive());
    }

    private HaitiHIVSummaryData summaryOfALowCd4(Locale locale) {
        Localization name = new Localization();
        name.setLocalizedValue("en", "CD4 Absolute count (mm3)");
        name.setLocalizedValue("fr", "Dénombrement des lymphocytes CD4 (mm3)");
        org.openelisglobal.test.valueholder.Test cd4 = new org.openelisglobal.test.valueholder.Test();
        cd4.setLocalizedTestName(name);
        Analysis analysis = new Analysis();
        analysis.setTest(cd4);

        Result low = mock(Result.class);
        when(low.getMinNormal()).thenReturn(500.0);
        when(low.getMaxNormal()).thenReturn(1500.0);
        when(low.getValue(true)).thenReturn("180");
        ResultService resultService = mock(ResultService.class);
        when(resultService.getResultsByAnalysis(analysis)).thenReturn(List.of(low));

        LocaleContextHolder.setLocale(locale);
        IndicatorHIV report = new IndicatorHIV();
        ReflectionTestUtils.setField(report, IndicatorHIV.class, "resultService", resultService, ResultService.class);
        report.analysisList = List.of(analysis);
        report.setHIVByTest();
        return report.testData.get(0);
    }
}
