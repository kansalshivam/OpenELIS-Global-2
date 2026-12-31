package org.openelisglobal.common.provider.query;

import static org.junit.Assert.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import ca.uhn.fhir.rest.client.api.IGenericClient;
import ca.uhn.fhir.rest.gclient.ICriterion;
import ca.uhn.fhir.rest.gclient.IQuery;
import ca.uhn.fhir.rest.gclient.IRead;
import ca.uhn.fhir.rest.gclient.IReadExecutable;
import ca.uhn.fhir.rest.gclient.IReadTyped;
import ca.uhn.fhir.rest.gclient.IUntypedQuery;
import ca.uhn.fhir.rest.server.exceptions.ResourceNotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import java.util.Optional;
import org.hl7.fhir.instance.model.api.IBaseBundle;
import org.hl7.fhir.r4.model.Bundle;
import org.hl7.fhir.r4.model.Practitioner;
import org.hl7.fhir.r4.model.Reference;
import org.hl7.fhir.r4.model.ServiceRequest;
import org.hl7.fhir.r4.model.Task;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.openelisglobal.clinicalfinding.service.ClinicalFindingService;
import org.openelisglobal.common.services.IStatusService;
import org.openelisglobal.common.services.StatusService.ExternalOrderStatus;
import org.openelisglobal.common.servlet.validation.AjaxServlet;
import org.openelisglobal.dataexchange.fhir.FhirConfig;
import org.openelisglobal.dataexchange.fhir.FhirUtil;
import org.openelisglobal.dataexchange.fhir.service.FhirPersistanceService;
import org.openelisglobal.dataexchange.order.valueholder.ElectronicOrder;
import org.openelisglobal.dataexchange.service.order.ElectronicOrderService;
import org.openelisglobal.organization.service.OrganizationService;
import org.openelisglobal.panel.service.PanelService;
import org.openelisglobal.panelitem.service.PanelItemService;
import org.openelisglobal.provider.service.ProviderService;
import org.openelisglobal.spring.util.SpringContext;
import org.openelisglobal.test.service.TestService;
import org.openelisglobal.typeofsample.service.TypeOfSampleService;
import org.openelisglobal.typeofsample.service.TypeOfSampleTestService;
import org.springframework.beans.factory.config.AutowireCapableBeanFactory;
import org.springframework.test.util.ReflectionTestUtils;

public class LabOrderSearchProviderRequesterTest {

    private AutowireCapableBeanFactory previousFactory;
    private FhirConfig fhirConfig;
    private FhirUtil fhirUtil;
    private ElectronicOrderService electronicOrderService;
    private FhirPersistanceService fhirPersistanceService;
    private IStatusService statusService;
    private AjaxServlet ajaxServlet;

    @Before
    public void setUp() {
        previousFactory = (AutowireCapableBeanFactory) ReflectionTestUtils.getField(SpringContext.class, "factory");
        AutowireCapableBeanFactory factory = mock(AutowireCapableBeanFactory.class);

        fhirConfig = mock(FhirConfig.class);
        fhirUtil = mock(FhirUtil.class);
        electronicOrderService = mock(ElectronicOrderService.class);
        fhirPersistanceService = mock(FhirPersistanceService.class);
        statusService = mock(IStatusService.class);
        ajaxServlet = mock(AjaxServlet.class);

        when(factory.getBean(FhirConfig.class)).thenReturn(fhirConfig);
        when(factory.getBean(FhirUtil.class)).thenReturn(fhirUtil);
        when(factory.getBean(TestService.class)).thenReturn(mock(TestService.class));
        when(factory.getBean(PanelService.class)).thenReturn(mock(PanelService.class));
        when(factory.getBean(PanelItemService.class)).thenReturn(mock(PanelItemService.class));
        when(factory.getBean(ProviderService.class)).thenReturn(mock(ProviderService.class));
        when(factory.getBean(TypeOfSampleTestService.class)).thenReturn(mock(TypeOfSampleTestService.class));
        when(factory.getBean(ElectronicOrderService.class)).thenReturn(electronicOrderService);
        when(factory.getBean(TypeOfSampleService.class)).thenReturn(mock(TypeOfSampleService.class));
        when(factory.getBean(FhirPersistanceService.class)).thenReturn(fhirPersistanceService);
        when(factory.getBean(OrganizationService.class)).thenReturn(mock(OrganizationService.class));
        when(factory.getBean(IStatusService.class)).thenReturn(statusService);
        when(factory.getBean(ClinicalFindingService.class)).thenReturn(mock(ClinicalFindingService.class));

        ReflectionTestUtils.setField(SpringContext.class, "factory", factory);
    }

    @After
    public void tearDown() {
        ReflectionTestUtils.setField(SpringContext.class, "factory", previousFactory);
    }

    @Test
    public void theClinicianOfTheOrderIsTheRequester_notTheOwnerOfTheTask() throws Exception {
        assertEquals("clinician", requesterOf("Practitioner/clinician", "Practitioner/lis-user"));
    }

    @Test
    public void theOwnerOfTheTaskIsTheRequester_whenTheOrderNamesNoClinician() throws Exception {
        assertEquals("lis-user", requesterOf(null, "Practitioner/lis-user"));
    }

    @Test
    public void theOwnerOfTheTaskIsTheRequester_whenTheClinicianIsNotStored() throws Exception {
        assertEquals("lis-user", requesterOf("Practitioner/unknown", "Practitioner/lis-user"));
    }

    private String requesterOf(String orderRequester, String taskOwner) throws Exception {
        String orderNumber = "ORD-1";
        ElectronicOrder eOrder = new ElectronicOrder();
        eOrder.setStatusId("1");
        when(electronicOrderService.getElectronicOrdersByExternalId(orderNumber)).thenReturn(List.of(eOrder));
        when(statusService.getExternalOrderStatusForID("1")).thenReturn(ExternalOrderStatus.NonConforming);
        when(fhirConfig.getLocalFhirStorePath()).thenReturn("http://localhost:8080/fhir");
        when(fhirConfig.getRemoteStorePaths()).thenReturn(new String[] { "http://remote/fhir" });

        ServiceRequest serviceRequest = new ServiceRequest();
        serviceRequest.setId("sr-1");
        if (orderRequester != null) {
            serviceRequest.setRequester(new Reference(orderRequester));
        }
        Bundle bundle = new Bundle();
        bundle.addEntry().setResource(serviceRequest);

        IGenericClient fhirClient = mock(IGenericClient.class);
        when(fhirUtil.getFhirClient("http://localhost:8080/fhir")).thenReturn(fhirClient);
        @SuppressWarnings("unchecked")
        IUntypedQuery<IBaseBundle> untypedQuery = mock(IUntypedQuery.class);
        @SuppressWarnings("unchecked")
        IQuery<IBaseBundle> srQuery = mock(IQuery.class);
        when(fhirClient.search()).thenReturn(untypedQuery);
        when(untypedQuery.forResource(ServiceRequest.class)).thenReturn(srQuery);
        when(srQuery.where(any(ICriterion.class))).thenReturn(srQuery);
        when(srQuery.include(any())).thenReturn(srQuery);
        when(srQuery.execute()).thenReturn(bundle);

        IRead read = mock(IRead.class);
        @SuppressWarnings("unchecked")
        IReadTyped<Practitioner> readTyped = mock(IReadTyped.class);
        when(fhirClient.read()).thenReturn(read);
        when(read.resource(Practitioner.class)).thenReturn(readTyped);
        when(readTyped.withId(anyString())).thenAnswer(invocation -> stored(invocation.getArgument(0)));

        Task task = new Task();
        task.setId("task-1");
        task.setOwner(new Reference(taskOwner));
        when(fhirPersistanceService.getTaskBasedOnServiceRequest(anyString())).thenReturn(Optional.of(task));

        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getParameter("orderNumber")).thenReturn(orderNumber);
        LabOrderSearchProvider provider = new LabOrderSearchProvider();
        provider.setServlet(ajaxServlet);

        provider.processRequest(request, mock(HttpServletResponse.class));

        return ((Practitioner) ReflectionTestUtils.getField(provider, "requesterPerson")).getIdElement().getIdPart();
    }

    @SuppressWarnings("unchecked")
    private static IReadExecutable<Practitioner> stored(String id) {
        IReadExecutable<Practitioner> readExecutable = mock(IReadExecutable.class);
        if ("unknown".equals(id)) {
            when(readExecutable.execute()).thenThrow(new ResourceNotFoundException(id));
        } else {
            Practitioner practitioner = new Practitioner();
            practitioner.setId(id);
            when(readExecutable.execute()).thenReturn(practitioner);
        }
        return readExecutable;
    }
}
