package org.openelisglobal.reports.action.implementation;

import static org.junit.Assert.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import jakarta.annotation.PreDestroy;
import java.util.List;
import java.util.Locale;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.openelisglobal.AppTestConfig;
import org.openelisglobal.BaseTestConfig;
import org.openelisglobal.BaseWebContextSensitiveTest;
import org.openelisglobal.IsolatedDatabase;
import org.openelisglobal.analysis.service.AnalysisService;
import org.openelisglobal.analysis.valueholder.Analysis;
import org.openelisglobal.common.services.IStatusService;
import org.openelisglobal.common.services.StatusService.AnalysisStatus;
import org.openelisglobal.internationalization.MessageUtil;
import org.openelisglobal.localization.valueholder.Localization;
import org.openelisglobal.reports.action.implementation.reportBeans.ARVReportData;
import org.openelisglobal.reports.action.implementation.reportBeans.EIDReportData;
import org.openelisglobal.reports.action.implementation.reportBeans.IndeterminateReportData;
import org.openelisglobal.reports.action.implementation.reportBeans.VLReportData;
import org.openelisglobal.result.service.ResultService;
import org.openelisglobal.result.valueholder.Result;
import org.openelisglobal.sample.valueholder.Sample;
import org.openelisglobal.spring.util.SpringContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.util.ReflectionTestUtils;
import org.testcontainers.containers.PostgreSQLContainer;

/**
 * A study report prints a result also when the lab has translated the test's
 * name into the user's language.
 */
@ContextConfiguration(inheritLocations = false, classes = { AppTestConfig.class,
        StudyPatientReportTestNameLanguageTest.TestConfig.class })
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@IsolatedDatabase
public class StudyPatientReportTestNameLanguageTest extends BaseWebContextSensitiveTest {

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

    private AnalysisService analysisService;
    private ResultService resultService;

    @Before
    public void useFrench() {
        LocaleContextHolder.setLocale(Locale.FRENCH);
        analysisService = mock(AnalysisService.class);
        resultService = mock(ResultService.class);
    }

    @After
    public void resetLocale() {
        LocaleContextHolder.resetLocaleContext();
    }

    @Test
    public void viralLoadReportPrintsTheResult() {
        PatientVLReport report = reportOn(new PatientVLVersion1Report(), PatientVLReport.class, "Viral Load",
                "Charge virale", AnalysisStatus.Finalized);
        VLReportData data = new VLReportData();
        report.setTestInfo(data);

        assertEquals("1000", data.getAmpli2());
        assertEquals("3.00", data.getAmpli2lo().trim());
    }

    @Test
    public void arvReportPrintsTheResult() {
        PatientARVReport report = reportOn(new PatientARVInitialVersion1Report(), PatientARVReport.class, "Viral Load",
                "Charge virale", AnalysisStatus.Finalized);
        ARVReportData data = new ARVReportData();
        report.setTestInfo(data);

        assertEquals("1000", data.getAmpli2());
    }

    @Test
    public void eidReportShowsATestInProgress() {
        PatientEIDReport report = reportOn(new PatientEIDVersion1Report(), PatientEIDReport.class, "DNA PCR", "PCR ADN",
                AnalysisStatus.NotStarted);
        EIDReportData data = new EIDReportData();
        report.setTestInfo(data);

        assertEquals(MessageUtil.getMessage("report.test.status.inProgress"), data.getHiv_status());
    }

    @Test
    public void indeterminateReportShowsATestInProgress() {
        PatientIndeterminateReport report = reportOn(new PatientIndeterminateVersion1Report(),
                PatientIndeterminateReport.class, "Integral", "Intégral", AnalysisStatus.NotStarted);
        IndeterminateReportData data = new IndeterminateReportData();
        report.setTestInfo(data);

        assertEquals(MessageUtil.getMessage("report.test.status.inProgress"), data.getIntegral());
    }

    /** The report on a sample with one test, whose result is 1000. */
    private <T extends RetroCIPatientReport> T reportOn(T report, Class<? super T> type, String english, String french,
            AnalysisStatus status) {
        Localization name = new Localization();
        name.setLocalizedValue("en", english);
        name.setLocalizedValue("fr", french);
        org.openelisglobal.test.valueholder.Test test = new org.openelisglobal.test.valueholder.Test();
        test.setLocalizedTestName(name);
        Analysis analysis = new Analysis();
        analysis.setTest(test);
        analysis.setStatusId(SpringContext.getBean(IStatusService.class).getStatusID(status));
        Result result = mock(Result.class);
        when(result.getValue()).thenReturn("1000");
        when(result.getValue(false)).thenReturn("1000");

        when(analysisService.getAnalysesBySampleId(any())).thenReturn(List.of(analysis));
        when(analysisService.withoutReorderedCancellations(any())).thenReturn(List.of(analysis));
        when(resultService.getResultsByAnalysis(analysis)).thenReturn(List.of(result));
        ReflectionTestUtils.setField(report, type, "analysisService", analysisService, AnalysisService.class);
        ReflectionTestUtils.setField(report, type, "resultService", resultService, ResultService.class);

        Sample sample = new Sample();
        sample.setId("1");
        report.reportSample = sample;
        return report;
    }
}
